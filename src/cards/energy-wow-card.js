/*
 * Energy WOW Cards for Home Assistant
 *   custom:energy-wow-card          live power (solar, consumption, charge, discharge, grid, ...)
 *   custom:battery-wow-card         battery with an animated liquid level and runtime estimate
 *   custom:battery-health-wow-card  battery health: SOH, cycles, cell balance, temperatures
 *   custom:energy-flow-wow-card     energy flow: where energy comes from and goes (now and today)
 *   (also defines energy-wow-dialog and energy-wow-editor)
 *
 * Tapping any card opens a full-screen history (6 h, 24 h, 7 days, 30 days). When the
 * energy flow card has a tariff configured, the other cards show cost as well (or they
 * can use their own: tariff, buy_price, ...). This file also provides the shared light
 * theme and per-device layout options used by other WOW cards.
 *
 * type: custom:energy-wow-card
 * entity: sensor.sun_power
 */
const EWC_VERSION = "1.9.1";
const WI = globalThis.__wowI18n; // from wow-core.js (deps: ["core"])

/* ---------- UI strings (en · es · ca); shared ones live in wow-core.js ---------- */
const E_I18N = {
  en: {
    err_power: 'Set "entity" (a power sensor in W or kW)', err_soc: 'Set "entity" (the battery state of charge in %)',
    err_health: "Set at least soh_entity, cell_voltage_min_entity/cell_voltage_max_entity, cell_temp_max_entity or cell_entities",
    err_flow: "Set at least solar_entity, grid_buy_entity / grid_entity or the battery", not_found: "Not found: {id}",
    td_peak: "peak", td_flat: "standard", td_valley: "off-peak", px_cheap: "cheap", px_normal: "normal", px_dear: "expensive",
    t_cost_today: "What it has cost today", t_income_today: "What you have earned today", t_value_today: "What that energy would cost from the grid",
    idle: "Idle", today_b: "Today <b>{e}</b>", tp_title_plain: "Electricity at {px}", tp_title: "Electricity at {px} ({p} period)", tp_rate: " · it costs {r} an hour right now",
    battery: "Battery", charging: "Charging", discharging: "Discharging", full: "Full", empty: "Empty",
    t_bat_saved: "What the battery has saved you today (calculated by the Energy Flow card)", bat_save_short: "saved ", bat_save_today: "Saved today ",
    upd_now: "Updated just now", upd_min: "Updated {n} min ago", upd_at: "Updated at {t}", upd_on: "Updated {wd} {t}",
    rg_6h: "6 h", rg_24h: "24 h", rg_7d: "7 days", rg_30d: "30 days", rg_today: "Today", rg_yday: "Yesterday",
    rl_6h: "the last 6 hours", rl_24h: "the last 24 hours", rl_7d: "the last 7 days", rl_30d: "the last 30 days",
    rs_today: "today", rs_yday: "yesterday", rs_7d: "in 7 days", rs_30d: "in 30 days",
    rc_today: "Today", rc_yday: "Yesterday", rc_7d: "In the last 7 days", rc_30d: "In the last 30 days",
    now_c: "Now", peak_24h: "24 h peak {p}", full_in: "Full in {d} · {t}", empty_in: "Empty in {d} · {t}",
    err_nostats_flow: "To see 7 or 30 days, the power sensors need long-term statistics (<b>state_class: measurement</b>). Meanwhile, try “Today” or “Yesterday”.",
    err_nostats: "This sensor has no long-term statistics. To see 30 days it needs <b>state_class: measurement</b>. Try 7 days or 24 h.",
    err_hist: "The history could not be loaded.", err_show: "The history could not be shown.",
    at_t: "at {t}", on_wd_at: "on {wd} {d} at {t}", pct_same: ", about the same as the previous period", pct_vs: ", {p} compared with the previous period",
    calculating: "Calculating…", hero_saved: "saved {r}", hero_extra: "extra {r}", hero_self: "self-sufficient {r}", balance: "Balance", self_suff: "Self-sufficiency",
    s_solar: "Sun", s_bat: "Battery", s_grid: "Grid", s_home: "Home", sold: "Sold",
    no_energy: "There is no energy data for this period yet.", from_solar: "from the sun", from_bat: "from the battery", from_grid: "from the grid", and_: " and ",
    fl_used: "{R} your home used <b>{e}</b>{list}.", fl_paid: " You paid <b>{c}</b> for {e} from the grid{sold}.", fl_sold: " and earned <b>{i}</b> for {e} sold",
    fl_base: " Without panels or battery you would have paid <b>{m}</b>", fl_bat_save: "; the battery saved you <b>{m}</b>.",
    fl_bat_neg: ". The battery has not yet made up for what charging it cost ({m}): it earns it back when you use it in the expensive hours.",
    fl_self: " Self-sufficiency: <b>{n} %</b>.",
    hint_price1: "To see what you pay and save, add the <b>electricity price</b> in the card editor: a fixed price, 3 periods (peak, standard and off-peak) or your hourly price sensor.",
    money: "Money", bought: "Bought", no_sell_price: "no selling price", sold_minus_bought: "sold − bought", bat_saving: "Battery savings", still_recovering: "still earning back the charge",
    vs_none: "compared with not having one", solar_saving: "Solar savings", use_and_sale: "use and sale", no_install: "Without the system", would_pay: "what you would have paid",
    fl_avg_below: "You bought at <b>{a}</b> on average, below the period's average price ({p}): the electricity you buy comes in cheaper hours.",
    fl_avg_above: "You bought at <b>{a}</b> on average, above the period's average price ({p}).",
    by_period_buy: "What you buy in each period", fl_all_valley: "{R} everything was {v} (weekend or national holiday): {e} bought for {m}.",
    fl_good: "Good: <b>{n} %</b> of what you buy is off-peak, the cheapest time.",
    fl_peak: "<b>{n} %</b> of what you buy is at peak time. If the battery keeps more for 10–14 h and 18–22 h on weekdays, you will save more.",
    fl_valley: "<b>{n} %</b> of what you buy is off-peak.",
    where_from: "Where your home's energy comes from", saving: "Savings", money_day: "Money through the day", saving_day: "Savings per day",
    best_day: "Best day: <b>{d}</b>, with {m} saved.", price: "Electricity price", cheapest: "Cheapest {w1} ({p1}), most expensive {w2} ({p2}).",
    solar_use: "Sun and consumption", production: "Production", summary: "Summary", total_saving: "Total savings", sum_save_s: "{r} · without the system {m}",
    bought_sold: "bought {c} · sold {i}", bat_home: "Battery → home", pct_home: "{n} % of what your home uses", self_s: "of the home without the grid",
    self_use: "Self-consumption", self_use_s: "of the solar used at home", solar_prod: "Solar production", home_use: "Home consumption", bat_s: "charged · discharged {e}",
    eq_cycles: "Equivalent cycles", capacity_n: "capacity {n} kWh",
    hint_price2: "To see <b>what you pay, what you earn and what the battery saves you</b> here, add your prices in the card editor (“Electricity price” section): a fixed price, 3 periods (peak, standard and off-peak) or your hourly price sensor.",
    approx: "Calculated from hourly averages in Home Assistant's statistics: the split between flows is approximate.",
    p_solar: "In {r}: <b>{e}</b> produced{pct}.", p_consumption: "In {r}: <b>{e}</b> used{pct}.", p_charge: "In {r}: <b>{e}</b> charged{pct}.", p_discharge: "In {r}: <b>{e}</b> discharged{pct}.",
    p_grid_buy: "In {r}: <b>{e}</b> bought from the grid{pct}.", p_grid_sell: "In {r}: <b>{e}</b> sold to the grid{pct}.", p_generic: "In {r}: <b>{e}</b> measured{pct}.",
    peak_at: " Peak of <b>{p}</b> {w}.", cost_was: " It cost <b>{m}</b>{avg}.", avg_s: "{a} on average", earned: " You earned <b>{m}</b>.",
    value_was: " Bought from the grid, that energy would have cost <b>{m}</b>.",
    energy: "Energy", prev_e: "previous {e}", cost: "Cost", income: "Income", value: "Value", peak: "Peak", average: "Average", active_time: "Active time", above: "above {p}", prev: "Previous",
    e_day: "Energy per day", e_hour: "Energy per hour", e_15: "Energy every 15 min", e_slot: "Energy per time slot",
    best_day_e: "Best day: <b>{t}</b>, with {e}.", best_slot: "Best time slot: <b>{t}</b>, with {e}.", power: "Power", prev_period: "Previous period", by_period: "By period",
    p_all_valley: "All {v} (weekend or national holiday): {e} for {m}.",
    hint_price3: "To see what it costs here, set the <b>electricity price</b> in your Energy Flow card (it applies to all of them) or in this card's editor.",
    b_stable: "In {r} it held steady", b_up: "In {r} it rose from {a} % to {b} %", b_down: "In {r} it fell from {a} % to {b} %", b_min: "; lowest <b>{n} %</b> {w}.",
    b_inout: " It charged <b>{a}</b> and discharged <b>{b}</b>.", min: "Lowest", max: "Highest", charged: "Charged", discharged: "Discharged", saving_today: "Saved today",
    per_flow: "from your Energy Flow card", reserve_ref: "reserve", charge: "Charge", discharge: "Discharge", soc_title: "State of charge", bat_power: "Battery power",
    charged_f: "Charged", discharged_f: "Discharged",
    hint_bat: "Add <b>charge_entity</b> and <b>discharge_entity</b> (or <b>power_entity</b>) to see the charge and discharge power, and the usable capacity for a more accurate runtime estimate.",
    no_data_period: "No data in this period.", no_data: "No data.",
    lvl_0: "Optimal", lvl_1: "Attention", lvl_2: "Check",
    ck_delta2: "Cells badly out of balance (Δ {n} mV)", ck_delta1: "Moderate imbalance between cells (Δ {n} mV)", ck_delta0: "Cells balanced (Δ {n} mV)",
    ck_vlow: "Low cell: {v} V (below {l} V)", ck_vhigh: "High cell: {v} V (above {l} V)", ck_hot2: "High temperature: {t} °C", ck_hot1: "Raised temperature: {t} °C",
    ck_cold2: "Below {l} °C: it must not be charged ({t} °C)", ck_cold1: "Cold cells ({t} °C): charging may be limited", ck_temp0: "Temperature fine ({a}–{b} °C)",
    ck_alarm: "BMS alarm: {name} ({state})", ck_alarm0: "No BMS alarms ({n} watched)",
    ck_mod_off: { one: "{n} module disconnected", other: "{n} modules disconnected" }, ck_blk_c: { one: "{n} module blocking charging", other: "{n} modules blocking charging" },
    ck_blk_d: { one: "{n} module blocking discharging", other: "{n} modules blocking discharging" }, ck_mod_on: { one: "{n} module online, none blocked", other: "{n} modules online, none blocked" },
    ck_lowv: "Voltage close to the low limit ({v} V / {l} V)", ck_soh0: "Health {n} %: good", ck_soh1: "Health {n} %: noticeable wear", ck_soh2: "Health {n} %: much reduced capacity",
    soh_l: "health", soc_l: "charge", cells: "Cells", temperature: "Temperature", health_name: "Battery health",
    cycles_n: { one: "{n} cycle", other: "{n} cycles" }, soc_n: "charge {n} %", hi_lo: "Highest: {a} · lowest: {b}", hot_cold: "Hottest: {a} · coldest: {b}",
    t_hot: "Hot", t_cold: "Cold", t_cool: "Cool", t_ok: "Fine", pack: "Pack", cap_s: "Cap.", modules_n: { one: "{n} module", other: "{n} modules" },
    alarms_n: { one: "{n} alarm", other: "{n} alarms" }, no_alarms: "No alarms", cell_n: "Cell {i}: {v} V", warnings_n: { one: "{n} warning", other: "{n} warnings" }, all_ok: "All good",
    checks: "Checks", not_enough: "Not enough data.", h_ins: "In {r} {list}.", h_delta: "the largest difference between cells was <b>{n} mV</b> {w}",
    h_tmax: "the temperature reached <b>{t} °C</b>", h_tmin: "it dropped to <b>{t} °C</b>", h_vlow: "the lowest cell read <b>{v} V</b>",
    max_s: "Max", min_s: "Min", cell_v: "Cell voltage", cell_high: "Highest cell", lower: "Lowest", ref_warn: "attention", ref_alert: "check", imbalance: "Cell imbalance (mV)",
    ref_high: "high", ref_cold: "cold", cell_hot: "Hottest cell", colder: "Coldest", current_a: "Current (A)", health_s: "Health", soh_title: "Health (SOH)",
    cells_vs_avg: "Each cell against the average", avg_now: "Average {v} V · right now",
    cur_limits: "Current limits", cur_limits_s: "charge / discharge (CCL/DCL)", volt_limits: "Voltage limits", now_v: "now {v} V",
    extreme_v: "Extreme cells (V)", ext_low: "↓ {id} (lowest)", extreme_t: "Extreme cells (°C)", ext_cold: "↓ {id} (coldest)",
    modules: "Modules", online_n: "{n} online", mod_s: "{a} offline · {b} blocking", capacity: "Capacity", cap_of: "of {i} {u} installed{k}",
    e_charged: "Energy charged", lifetime: "lifetime total", e_discharged: "Energy discharged", full_cycles: "≈ {n} full cycles", alarms_t: "Alarms ({n})",
    period_summary: "Period summary", max_delta: "Max Δ", lowest_cell: "Lowest cell", max_temp: "Max temp.", min_temp: "Min temp.", max_charge: "Max charge", max_discharge: "Max discharge",
    cycles: "Cycles", est_cycles: "estimated from energy discharged",
    energy_name: "Energy", calm: "All calm: no energy is moving right now.", see_stats: "See energy and money statistics", see_detail: "See details",
    no_flow: "No energy is moving right now.", w_solar: "sun", w_bat: "battery", w_grid: "grid",
    say_today: "Today the home has used {e}", say_now: "The home is using {e}", sold_e: "sold {e}", selling_e: "selling {e}", charged_e: "charged {e}", charging_e: "charging {e}",
    say_period: "electricity at {px} ({p})", say_price: "electricity at {px}", say_self: "self-sufficiency {n}",
    tip_solar: "{n} % of what the sun gives", tip_bat: "{n} % of what the battery delivers", tip_grid: "{n} % of what comes from the grid",
    bal_today: "Balance today", bought_today: "Bought today", sold_today: "Sold today", money_title: "Bought {c} · sold {i}",
    tap_money: "Tap to see what you pay and what you save", add_price: "Set the electricity price to see it in money", set_price: "Set the price",
    o_history: "Open history", o_kind_solar: "Solar", o_kind_consumption: "Consumption", o_kind_charge: "Battery charge", o_kind_discharge: "Battery discharge",
    o_kind_grid_buy: "Grid import", o_kind_grid_sell: "Grid export", o_kind_generic: "Generic", o_soc: "Charge",
    sec_pack: "Pack and capacity", sec_thresholds: "Thresholds", sec_names: "Names and advanced",
    o_fixed: "Fixed price", o_td: "3 periods: peak, standard and off-peak", o_sensor: "Price that changes during the day (sensor)", o_inherit: "The home's (WOW Cards settings)",
    tt_td: "3 periods (peak {p} · standard {f} · off-peak {v} {c}/kWh)", tt_sensor: "hourly price ({id})", tt_fixed: "fixed price of {px}", tt_tou: "by the hour ({p} {c}/kWh)", o_tou: "By the hour (its own schedule)",
    h_tariff_tou: "Its hours are in the YAML (tou). For the whole home, set them in the WOW Cards settings.",
    h_cap_manual_auto: "Manual. Leave it empty and I will use {k} kWh ({ah} Ah × {v} V from your battery).", h_cap_manual: "Manual: installed Ah × nominal voltage ÷ 1000.",
    h_cap_auto: "Automatic: {k} kWh ({ah} Ah × {v} V, read from your battery). Enter a value only if you want a different one.",
    h_cap_none: "Leave it empty to work it out automatically if your battery reports its installed Ah. Otherwise enter it: Ah × nominal voltage ÷ 1000 (e.g. {ex}).",
    h_cost_always: " It always shows when you open the card (fullscreen view).", h_cost_hidden: "Hidden on the card.",
    h_cost_flow: "Shows today's money on the card and the current price period. The price is the home's, in WOW Cards settings.",
    h_cost_bat: "Shows what the battery has saved you today, with the same calculation as your Energy Flow card.",
    h_cost_bat_none: "Set the electricity price in WOW Cards settings to see what the battery saves you.",
    h_cost_own: "Uses its own tariff: {t}.", h_cost_shared: "Uses the home price: {t}.",
    h_cost_none: "No electricity price yet: set it for the whole home in WOW Cards settings, or choose one here.",
    h_reserve: "The minimum % the inverter always keeps in the battery and never uses (on Victron: ESS → “Minimum SOC”). It is marked on the chart and used to work out how much time you have left. If you don't know it, leave it empty.",
    h_tariff_td: "Spanish 2.0TD schedule: peak 10–14 h and 18–22 h, standard 8–10 h, 14–18 h and 22–24 h, off-peak 0–8 h. Weekends and national holidays are off-peak all day.",
    h_currency: "Default: {c} (Home Assistant's currency).",
    h_counter: "This sensor is an energy counter (kWh): I convert it to power myself. If you have the power sensor (W), it is more accurate and responds instantly.",
    h_home_entity: "Leave it empty to calculate it from the other flows.",
    h_buy_price_entity: "If your price changes during the day, choose its sensor: PVPC, Octopus, Tibber, Nord Pool or any other in your country. Otherwise leave this empty and set a fixed price.",
    h_buy_price: "What you pay for each kWh you buy (with taxes, if you want it to match your bill).",
    h_sell_price: "What you are paid for the energy you sell (export credit).", h_energy_entity: "Leave it empty to integrate the power since midnight.",
    h_power_entity: "Use this, or charge and discharge separately.", h_updated_entity: "Empty: the most recent update of all the card's sensors is used.",
    h_layout: "Automatic changes by itself when you make the card taller or shorter. If you choose a fixed one and have already resized the card by hand, adjust it in the Layout tab too.",
    dev_title: "Layout per device", o_same_layout: "Same as “Layout”", l_layout_phone: "Phone", l_layout_tablet: "Tablet", l_layout_desktop: "Desktop",
    h_layout_phone: "Right now you are on: {d}. Phone < 600 px; tablet up to 1200 px or touch screen; desktop beyond that.",
    h_layout_desktop: "For the height to change too, leave the card size untouched in the Layout tab.",
    o_auto_height: "Automatic (by height)", o_small: "Small · 2 rows", o_medium: "Medium · 3 rows", o_large: "Large · 4 rows", o_compact2: "Compact · 2 rows", o_dial: "Dial · 4 rows",
    l_entity: "Entity", l_kind: "Type", l_color: "Colour (#hex)", l_invert: "Invert the sign", l_energy_entity: "Today's energy (kWh, optional)", l_idle_threshold: "Idle threshold (W)",
    l_max: "Ring maximum power (W)", l_hours_to_show: "Mini chart hours", l_default_range: "Range when opened", l_tap_action: "On tap",
    l_charge_entity: "Charge power", l_discharge_entity: "Discharge power", l_power_entity: "Signed power (+ charging)", l_power_invert: "Invert the power sign",
    l_capacity_kwh: "Usable capacity (kWh)", l_reserve: "Reserve (%)", l_decimals: "Show decimals",
    l_chemistry: "Chemistry", l_soh_entity: "Health (SOH)", l_soc_entity: "State of charge (SOC)", l_cycles_entity: "Cycles", l_cell_voltage_min_entity: "Minimum cell voltage",
    l_cell_voltage_max_entity: "Maximum cell voltage", l_cell_voltage_delta_entity: "Cell difference", l_cell_voltage_min_id_entity: "Lowest cell ID", l_cell_voltage_max_id_entity: "Highest cell ID",
    l_cell_temp_min_entity: "Minimum cell temperature", l_cell_temp_max_entity: "Maximum cell temperature", l_cell_temp_min_id_entity: "Coldest cell ID", l_cell_temp_max_id_entity: "Hottest cell ID",
    l_temp_entities: "Other temperatures", l_voltage_entity: "Pack voltage", l_current_entity: "Current", l_capacity_entity: "Remaining capacity (Ah)",
    l_installed_capacity_entity: "Installed capacity (Ah)", l_nominal_voltage: "Nominal voltage (V)",
    l_charged_energy_entity: "Total energy charged", l_discharged_energy_entity: "Total energy discharged", l_charge_current_limit_entity: "Charge limit (CCL)",
    l_discharge_current_limit_entity: "Discharge limit (DCL)", l_charge_voltage_limit_entity: "Charge voltage limit (CVL)", l_low_voltage_limit_entity: "Low voltage limit",
    l_modules_online_entity: "Modules online", l_modules_offline_entity: "Modules offline", l_modules_blocking_charge_entity: "Modules blocking charging",
    l_modules_blocking_discharge_entity: "Modules blocking discharging", l_alarm_entities: "Alarms", bh_fill: "Fill in every field from your battery:", bh_btn: "{d} · {n} fields", bh_done: "Filled in {n} fields from {d}. Check them below.", l_compact_value: "Big number on the small version",
    l_delta_warn: "Δ attention (mV)", l_delta_alert: "Δ check (mV)", l_temp_warn: "Temp. attention (°C)", l_temp_alert: "Temp. check (°C)", l_cold_warn: "Cold attention (°C)",
    l_cold_alert: "Cold check (°C)", l_soh_warn: "SOH attention (%)", l_soh_alert: "SOH check (%)",
    l_solar_entity: "Solar production", l_grid_entity: "Signed grid (+ import)", l_grid_invert: "Invert the grid sign", l_grid_buy_entity: "Grid import", l_grid_sell_entity: "Grid export",
    l_battery_power_entity: "Signed battery (+ charging)", l_battery_power_invert: "Invert the battery sign", l_battery_charge_entity: "Battery charge",
    l_battery_discharge_entity: "Battery discharge", l_battery_soc_entity: "Battery charge (%)", l_home_entity: "Home consumption (optional)", l_max_power: "Maximum power (W)",
    l_solar_name: "Sun name", l_grid_name: "Grid name", l_home_name: "Home name", l_battery_name: "Battery name",
    l_tariff: "Tariff type", l_price_peak: "Peak", l_price_flat: "Standard", l_price_valley: "Off-peak",
    l_buy_price_entity: "Buying price sensor", l_buy_price: "Fixed buying price", l_sell_price_entity: "Selling price sensor", l_sell_price: "Fixed selling price", l_currency: "Currency",
    l_show_cost: "Show the price on the card", l_default_view: "View when opened", l_updated_entity: "Sensor for “Updated”",
    desc_energy: "Live power with glow, particles and a 24 h chart. Tap for fullscreen history.",
    desc_battery: "Battery with an animated liquid level, status and estimated runtime. Tap for fullscreen history.",
    desc_flow: "Energy flow: where power comes from, where it goes, what it costs and what it saves.",
    desc_health: "Battery health: SOH, cycles, cell balance, temperatures and current, with warnings.",
  },
  es: {
    err_power: 'Indica "entity" (un sensor de potencia en W o kW)', err_soc: 'Indica "entity" (el estado de carga de la batería en %)',
    err_health: "Indica al menos soh_entity, cell_voltage_min_entity/cell_voltage_max_entity, cell_temp_max_entity o cell_entities",
    err_flow: "Indica al menos solar_entity, grid_buy_entity / grid_entity o la batería", not_found: "No encontrada: {id}",
    td_peak: "punta", td_flat: "llano", td_valley: "valle", px_cheap: "barata", px_normal: "normal", px_dear: "cara",
    t_cost_today: "Lo que ha costado hoy", t_income_today: "Lo que has cobrado hoy", t_value_today: "Lo que valdría esa energía comprada a la red",
    idle: "En reposo", today_b: "Hoy <b>{e}</b>", tp_title_plain: "Luz a {px}", tp_title: "Luz en {p} a {px}", tp_rate: " · ahora cuesta {r} por hora",
    battery: "Batería", charging: "Cargando", discharging: "Descargando", full: "Llena", empty: "Vacía",
    t_bat_saved: "Lo que te ha ahorrado hoy la batería (calculado por el Río de energía)", bat_save_short: "ahorro ", bat_save_today: "Hoy ha ahorrado ",
    upd_now: "Actualizado ahora mismo", upd_min: "Actualizado hace {n} min", upd_at: "Actualizado a las {t}", upd_on: "Actualizado el {wd} {t}",
    rg_6h: "6 h", rg_24h: "24 h", rg_7d: "7 días", rg_30d: "30 días", rg_today: "Hoy", rg_yday: "Ayer",
    rl_6h: "las últimas 6 horas", rl_24h: "las últimas 24 horas", rl_7d: "los últimos 7 días", rl_30d: "los últimos 30 días",
    rs_today: "hoy", rs_yday: "ayer", rs_7d: "en 7 días", rs_30d: "en 30 días",
    rc_today: "Hoy", rc_yday: "Ayer", rc_7d: "En los últimos 7 días", rc_30d: "En los últimos 30 días",
    now_c: "Ahora", peak_24h: "pico 24 h {p}", full_in: "Llena en {d} · {t}", empty_in: "Vacía en {d} · {t}",
    err_nostats_flow: "Para ver 7 o 30 días, los sensores de potencia necesitan estadísticas a largo plazo (<b>state_class: measurement</b>). Mientras tanto, prueba con «Hoy» o «Ayer».",
    err_nostats: "No hay estadísticas a largo plazo para este sensor. Para ver 30 días necesita <b>state_class: measurement</b> en el sensor. Prueba con 7 días o 24 h.",
    err_hist: "No se pudo cargar el historial.", err_show: "No se pudo mostrar el historial.",
    at_t: "a las {t}", on_wd_at: "el {wd} {d} a las {t}", pct_same: ", prácticamente igual que en el periodo anterior", pct_vs: ", {p} frente al periodo anterior",
    calculating: "Calculando…", hero_saved: "ahorrados {r}", hero_extra: "de más {r}", hero_self: "de autosuficiencia {r}", balance: "Balance", self_suff: "Autosuficiencia",
    s_solar: "Sol", s_bat: "Batería", s_grid: "Red", s_home: "Casa", sold: "Vendido",
    no_energy: "No hay datos de energía para este periodo todavía.", from_solar: "del sol", from_bat: "de la batería", from_grid: "de la red", and_: " y ",
    fl_used: "{R} tu casa ha usado <b>{e}</b>{list}.", fl_paid: " Has pagado <b>{c}</b> por {e} de la red{sold}.", fl_sold: " y cobrado <b>{i}</b> por {e} vendidos",
    fl_base: " Sin placas ni batería habrías pagado <b>{m}</b>", fl_bat_save: "; la batería te ha ahorrado <b>{m}</b>.",
    fl_bat_neg: ". La batería todavía no compensa lo que costó cargarla ({m}): lo recupera cuando la usas en las horas caras.",
    fl_self: " Autosuficiencia del <b>{n} %</b>.",
    hint_price1: "Para ver cuánto pagas y cuánto ahorras, añade el <b>precio de la luz</b> en el editor de la tarjeta: precio fijo, 3 tramos (punta, llano y valle) o tu sensor de PVPC.",
    money: "Dinero", bought: "Comprado", no_sell_price: "sin precio de venta", sold_minus_bought: "vendido − comprado", bat_saving: "Ahorro batería", still_recovering: "aún recuperando la carga",
    vs_none: "frente a no tenerla", solar_saving: "Ahorro sol", use_and_sale: "consumo y venta", no_install: "Sin instalación", would_pay: "lo que habrías pagado",
    fl_avg_below: "Has comprado a <b>{a}</b> de media, por debajo del precio medio del periodo ({p}): la luz que compras llega en horas más baratas.",
    fl_avg_above: "Has comprado a <b>{a}</b> de media, por encima del precio medio del periodo ({p}).",
    by_period_buy: "Lo que compras por tramo", fl_all_valley: "{R} todo ha sido {v} (fin de semana o festivo nacional): {e} comprados a {m}.",
    fl_good: "Bien: el <b>{n} %</b> de lo que compras es en valle, la hora más barata.",
    fl_peak: "El <b>{n} %</b> de lo que compras es en punta. Si la batería guarda más para las 10–14 h y 18–22 h entre semana, ahorrarás más.",
    fl_valley: "El <b>{n} %</b> de lo que compras es en valle.",
    where_from: "De dónde sale la energía de tu casa", saving: "Ahorro", money_day: "Dinero a lo largo del día", saving_day: "Ahorro por día",
    best_day: "Mejor día: <b>{d}</b> con {m} ahorrados.", price: "Precio de la luz", cheapest: "Más barata {w1} ({p1}), más cara {w2} ({p2}).",
    solar_use: "Sol y consumo", production: "Producción", summary: "Resumen", total_saving: "Ahorro total", sum_save_s: "{r} · sin instalación {m}",
    bought_sold: "comprado {c} · vendido {i}", bat_home: "Batería → casa", pct_home: "{n} % de lo que usa tu casa", self_s: "de la casa sin red",
    self_use: "Autoconsumo", self_use_s: "del sol usado en casa", solar_prod: "Producción solar", home_use: "Consumo de la casa", bat_s: "cargada · descargada {e}",
    eq_cycles: "Ciclos equivalentes", capacity_n: "capacidad {n} kWh",
    hint_price2: "Para ver aquí <b>cuánto pagas, cuánto cobras y cuánto te ahorra la batería</b>, añade tus precios en el editor de la tarjeta (sección «Precio de la luz»): precio fijo, 3 tramos (punta, llano y valle) o tu sensor de PVPC.",
    approx: "Calculado con medias horarias de las estadísticas de Home Assistant: el reparto entre corrientes es aproximado.",
    p_solar: "En {r} se han producido <b>{e}</b>{pct}.", p_consumption: "En {r} se han consumido <b>{e}</b>{pct}.", p_charge: "En {r} se han cargado <b>{e}</b>{pct}.",
    p_discharge: "En {r} se han descargado <b>{e}</b>{pct}.", p_grid_buy: "En {r} se han comprado a la red <b>{e}</b>{pct}.", p_grid_sell: "En {r} se han vendido a la red <b>{e}</b>{pct}.",
    p_generic: "En {r} se han medido <b>{e}</b>{pct}.",
    peak_at: " Pico de <b>{p}</b> {w}.", cost_was: " Ha costado <b>{m}</b>{avg}.", avg_s: "{a} de media", earned: " Has cobrado <b>{m}</b>.",
    value_was: " Comprada a la red, esa energía habría costado <b>{m}</b>.",
    energy: "Energía", prev_e: "anterior {e}", cost: "Coste", income: "Ingresos", value: "Valor", peak: "Pico", average: "Media", active_time: "Tiempo activo", above: "por encima de {p}", prev: "Anterior",
    e_day: "Energía por día", e_hour: "Energía por hora", e_15: "Energía cada 15 min", e_slot: "Energía por franja",
    best_day_e: "Mejor día: <b>{t}</b> con {e}.", best_slot: "Mejor franja: <b>{t}</b> con {e}.", power: "Potencia", prev_period: "Periodo anterior", by_period: "Por tramo",
    p_all_valley: "Todo en {v} (fin de semana o festivo nacional): {e} por {m}.",
    hint_price3: "Para ver aquí lo que cuesta, configura el <b>precio de la luz</b> en tu tarjeta «Río de energía» (se usa en todas) o en el editor de esta tarjeta.",
    b_stable: "En {r} se ha mantenido estable", b_up: "En {r} ha subido de {a} % a {b} %", b_down: "En {r} ha bajado de {a} % a {b} %", b_min: "; mínimo <b>{n} %</b> {w}.",
    b_inout: " Ha cargado <b>{a}</b> y descargado <b>{b}</b>.", min: "Mínimo", max: "Máximo", charged: "Cargado", discharged: "Descargado", saving_today: "Ahorro hoy",
    per_flow: "según tu Río de energía", reserve_ref: "reserva", charge: "Carga", discharge: "Descarga", soc_title: "Estado de carga", bat_power: "Potencia de la batería",
    charged_f: "Cargada", discharged_f: "Descargada",
    hint_bat: "Añade <b>charge_entity</b> y <b>discharge_entity</b> (o <b>power_entity</b>) para ver la potencia de carga y descarga, y la capacidad útil para una autonomía más precisa.",
    no_data_period: "Sin datos en este periodo.", no_data: "Sin datos.",
    lvl_0: "Óptimo", lvl_1: "Atención", lvl_2: "Revisar",
    ck_delta2: "Celdas muy desequilibradas (Δ {n} mV)", ck_delta1: "Desequilibrio moderado entre celdas (Δ {n} mV)", ck_delta0: "Celdas equilibradas (Δ {n} mV)",
    ck_vlow: "Celda baja: {v} V (por debajo de {l} V)", ck_vhigh: "Celda alta: {v} V (por encima de {l} V)", ck_hot2: "Temperatura alta: {t} °C", ck_hot1: "Temperatura elevada: {t} °C",
    ck_cold2: "Por debajo de {l} °C: no se debe cargar ({t} °C)", ck_cold1: "Celdas frías ({t} °C): la carga puede ir limitada", ck_temp0: "Temperatura correcta ({a}–{b} °C)",
    ck_alarm: "Alarma del BMS: {name} ({state})", ck_alarm0: "Sin alarmas del BMS ({n} vigiladas)",
    ck_mod_off: "{n} módulo(s) desconectado(s)", ck_blk_c: "{n} módulo(s) bloqueando la carga", ck_blk_d: "{n} módulo(s) bloqueando la descarga", ck_mod_on: "{n} módulos en línea, ninguno bloqueado",
    ck_lowv: "Tensión cerca del límite bajo ({v} V / {l} V)", ck_soh0: "Salud {n} %: buena", ck_soh1: "Salud {n} %: degradación apreciable", ck_soh2: "Salud {n} %: capacidad muy reducida",
    soh_l: "salud", soc_l: "carga", cells: "Celdas", temperature: "Temperatura", health_name: "Salud de la batería",
    cycles_n: "{n} ciclos", soc_n: "carga {n} %", hi_lo: "Más alta: {a} · más baja: {b}", hot_cold: "Más caliente: {a} · más fría: {b}",
    t_hot: "Caliente", t_cold: "Fría", t_cool: "Fresca", t_ok: "Correcta", pack: "Pack", cap_s: "Cap.", modules_n: "{n} módulos",
    alarms_n: { one: "{n} alarma", other: "{n} alarmas" }, no_alarms: "Sin alarmas", cell_n: "Celda {i}: {v} V", warnings_n: { one: "{n} aviso", other: "{n} avisos" }, all_ok: "Todo en orden",
    checks: "Comprobaciones", not_enough: "Sin datos suficientes.", h_ins: "En {r} {list}.", h_delta: "la mayor diferencia entre celdas fue <b>{n} mV</b> {w}",
    h_tmax: "la temperatura llegó a <b>{t} °C</b>", h_tmin: "bajó hasta <b>{t} °C</b>", h_vlow: "la celda más baja marcó <b>{v} V</b>",
    max_s: "Máx", min_s: "Mín", cell_v: "Voltaje de celdas", cell_high: "Celda más alta", lower: "Más baja", ref_warn: "atención", ref_alert: "revisar", imbalance: "Desequilibrio entre celdas (mV)",
    ref_high: "alta", ref_cold: "fría", cell_hot: "Celda más caliente", colder: "Más fría", current_a: "Corriente (A)", health_s: "Salud", soh_title: "Salud (SOH)",
    cells_vs_avg: "Cada celda frente a la media", avg_now: "Media {v} V · ahora mismo",
    cur_limits: "Límites de corriente", cur_limits_s: "carga / descarga (CCL/DCL)", volt_limits: "Límites de tensión", now_v: "ahora {v} V",
    extreme_v: "Celdas extremas (V)", ext_low: "↓ {id} (más baja)", extreme_t: "Celdas extremas (°C)", ext_cold: "↓ {id} (más fría)",
    modules: "Módulos", online_n: "{n} en línea", mod_s: "{a} fuera · {b} bloqueando", capacity: "Capacidad", cap_of: "de {i} {u} instalados{k}",
    e_charged: "Energía cargada", lifetime: "total histórico", e_discharged: "Energía descargada", full_cycles: "≈ {n} ciclos completos", alarms_t: "Alarmas ({n})",
    period_summary: "Resumen del periodo", max_delta: "Δ máximo", lowest_cell: "Celda más baja", max_temp: "Temp. máxima", min_temp: "Temp. mínima", max_charge: "Carga máx.", max_discharge: "Descarga máx.",
    cycles: "Ciclos", est_cycles: "estimados por energía descargada",
    energy_name: "Energía", calm: "Todo en calma: ahora mismo no se mueve energía.", see_stats: "Ver estadísticas de energía y dinero", see_detail: "Ver detalle",
    no_flow: "Ahora mismo no se mueve energía.", w_solar: "sol", w_bat: "batería", w_grid: "red",
    say_today: "Hoy la casa ha usado {e}", say_now: "La casa usa {e}", sold_e: "vendido {e}", selling_e: "vendes {e}", charged_e: "cargado {e}", charging_e: "cargando {e}",
    say_period: "luz en {p} {px}", say_price: "luz a {px}", say_self: "autosuficiencia {n}",
    tip_solar: "{n} % de lo que da el sol", tip_bat: "{n} % de lo que entrega la batería", tip_grid: "{n} % de lo que llega de la red",
    bal_today: "Balance hoy", bought_today: "Comprado hoy", sold_today: "Vendido hoy", money_title: "Comprado {c} · vendido {i}",
    tap_money: "Toca para ver lo que pagas y lo que ahorras", add_price: "Pon el precio de la luz para verlo en dinero", set_price: "Poner el precio",
    o_history: "Abrir historial", o_kind_solar: "Solar", o_kind_consumption: "Consumo", o_kind_charge: "Carga de batería", o_kind_discharge: "Descarga de batería",
    o_kind_grid_buy: "Compra a la red", o_kind_grid_sell: "Venta a la red", o_kind_generic: "Genérico", o_soc: "Carga",
    sec_pack: "Pack y capacidad", sec_thresholds: "Umbrales", sec_names: "Nombres y avanzado",
    o_fixed: "Precio fijo", o_td: "3 tramos: punta, llano y valle", o_sensor: "Precio que cambia durante el día (sensor: PVPC, Octopus…)", o_inherit: "La de la casa (ajustes de WOW Cards)",
    tt_td: "3 tramos (punta {p} · llano {f} · valle {v} {c}/kWh)", tt_sensor: "precio por horas ({id})", tt_fixed: "precio fijo de {px}", tt_tou: "por horas ({p} {c}/kWh)", o_tou: "Por horas (su propio horario)",
    h_tariff_tou: "Sus horas están en el YAML (tou). Para toda la casa, ponlas en los ajustes de WOW Cards.",
    h_cap_manual_auto: "Manual. Si lo dejas vacío usaré {k} kWh ({ah} Ah × {v} V de tu batería).", h_cap_manual: "Manual: Ah instalados × tensión nominal ÷ 1000.",
    h_cap_auto: "Automático: {k} kWh ({ah} Ah × {v} V, leído de tu batería). Escribe un valor solo si quieres otro.",
    h_cap_none: "Déjalo vacío para calcularla sola si tu batería publica los Ah instalados. Si no, escríbela: Ah × tensión nominal ÷ 1000 (p. ej. {ex}).",
    h_cost_always: " Al abrir la tarjeta (vista completa) se ve siempre.", h_cost_hidden: "Oculto en la tarjeta.",
    h_cost_flow: "Muestra el dinero de hoy en la tarjeta y el tramo de ahora. El precio es el de la casa, en los ajustes de WOW Cards.",
    h_cost_bat: "Muestra lo que te ha ahorrado hoy la batería, con el mismo cálculo que tu Río de energía.",
    h_cost_bat_none: "Pon el precio de la luz en los ajustes de WOW Cards para ver lo que te ahorra la batería.",
    h_cost_own: "Usa su propia tarifa: {t}.", h_cost_shared: "Usa el precio de la casa: {t}.",
    h_cost_none: "Aún no hay precio de la luz: ponlo para toda la casa en los ajustes de WOW Cards, o elige uno aquí.",
    h_reserve: "El % mínimo que el inversor deja siempre en la batería y no gasta (en Victron: ESS → «SOC mínimo»). Se marca en la gráfica y sirve para calcular cuánto tiempo te queda. Si no lo sabes, déjalo vacío.",
    h_tariff_td: "Horario de la 2.0TD: punta 10–14 h y 18–22 h, llano 8–10 h, 14–18 h y 22–24 h, valle 0–8 h. Fines de semana y festivos nacionales, todo valle.",
    h_currency: "Por defecto {c}.",
    h_counter: "Este sensor es un contador de energía (kWh): lo convierto a potencia yo solo. Si tienes el de potencia (W), es más preciso y responde al instante.",
    h_home_entity: "Si lo dejas vacío se calcula con el resto de flujos.",
    h_buy_price_entity: "Si tu precio cambia a lo largo del día, elige su sensor: PVPC, Octopus, Tibber, Nord Pool o el de tu país. Si no, deja esto vacío y pon un precio fijo.",
    h_buy_price: "Lo que pagas por cada kWh que compras (con impuestos, si quieres verlo como en la factura).",
    h_sell_price: "Lo que te pagan por la energía que vendes (compensación de excedentes).", h_energy_entity: "Si lo dejas vacío se calcula integrando la potencia desde medianoche.",
    h_power_entity: "Usa esto o carga y descarga por separado.", h_updated_entity: "Vacío: se usa el dato más reciente de todos los sensores de la tarjeta.",
    h_layout: "Automático cambia solo al hacer la tarjeta más alta o más baja. Si eliges uno fijo y ya cambiaste el tamaño a mano, ajústalo también en la pestaña Diseño.",
    dev_title: "Formato por dispositivo", o_same_layout: "Igual que «Formato»", l_layout_phone: "Teléfono", l_layout_tablet: "Tablet", l_layout_desktop: "Escritorio",
    h_layout_phone: "Ahora mismo estás en: {d}. Teléfono < 600 px; tablet hasta 1200 px o pantalla táctil; escritorio a partir de ahí.",
    h_layout_desktop: "Para que el alto cambie también, deja el tamaño de la tarjeta sin tocar en la pestaña Diseño.",
    o_auto_height: "Automático (según el alto)", o_small: "Pequeña · 2 filas", o_medium: "Mediana · 3 filas", o_large: "Grande · 4 filas", o_compact2: "Compacta · 2 filas", o_dial: "Dial · 4 filas",
    l_entity: "Entidad", l_kind: "Tipo", l_color: "Color (#hex)", l_invert: "Invertir signo", l_energy_entity: "Energía de hoy (kWh, opcional)", l_idle_threshold: "Umbral de reposo (W)",
    l_max: "Potencia máxima del anillo (W)", l_hours_to_show: "Horas del minigráfico", l_default_range: "Rango al abrir", l_tap_action: "Al tocar",
    l_charge_entity: "Potencia de carga", l_discharge_entity: "Potencia de descarga", l_power_entity: "Potencia con signo (+ carga)", l_power_invert: "Invertir signo de la potencia",
    l_capacity_kwh: "Capacidad útil (kWh)", l_reserve: "Reserva (%)", l_decimals: "Mostrar decimales",
    l_chemistry: "Química", l_soh_entity: "Salud (SOH)", l_soc_entity: "Estado de carga (SOC)", l_cycles_entity: "Ciclos", l_cell_voltage_min_entity: "Voltaje mínimo de celda",
    l_cell_voltage_max_entity: "Voltaje máximo de celda", l_cell_voltage_delta_entity: "Diferencia entre celdas", l_cell_voltage_min_id_entity: "ID celda más baja", l_cell_voltage_max_id_entity: "ID celda más alta",
    l_cell_temp_min_entity: "Temperatura mínima de celda", l_cell_temp_max_entity: "Temperatura máxima de celda", l_cell_temp_min_id_entity: "ID celda más fría", l_cell_temp_max_id_entity: "ID celda más caliente",
    l_temp_entities: "Otras temperaturas", l_voltage_entity: "Tensión del pack", l_current_entity: "Corriente", l_capacity_entity: "Capacidad restante (Ah)",
    l_installed_capacity_entity: "Capacidad instalada (Ah)", l_nominal_voltage: "Tensión nominal (V)",
    l_charged_energy_entity: "Energía cargada total", l_discharged_energy_entity: "Energía descargada total", l_charge_current_limit_entity: "Límite de carga (CCL)",
    l_discharge_current_limit_entity: "Límite de descarga (DCL)", l_charge_voltage_limit_entity: "Límite de tensión de carga (CVL)", l_low_voltage_limit_entity: "Límite de tensión baja",
    l_modules_online_entity: "Módulos en línea", l_modules_offline_entity: "Módulos fuera de línea", l_modules_blocking_charge_entity: "Módulos bloqueando carga",
    l_modules_blocking_discharge_entity: "Módulos bloqueando descarga", l_alarm_entities: "Alarmas", bh_fill: "Rellena todos los campos con tu batería:", bh_btn: "{d} · {n} campos", bh_done: "Rellenados {n} campos desde {d}. Revísalos abajo.", l_compact_value: "Número grande de la versión pequeña",
    l_delta_warn: "Δ atención (mV)", l_delta_alert: "Δ revisar (mV)", l_temp_warn: "Temp. atención (°C)", l_temp_alert: "Temp. revisar (°C)", l_cold_warn: "Frío atención (°C)",
    l_cold_alert: "Frío revisar (°C)", l_soh_warn: "SOH atención (%)", l_soh_alert: "SOH revisar (%)",
    l_solar_entity: "Producción solar", l_grid_entity: "Red con signo (+ compra)", l_grid_invert: "Invertir signo de la red", l_grid_buy_entity: "Compra a la red", l_grid_sell_entity: "Venta a la red",
    l_battery_power_entity: "Batería con signo (+ carga)", l_battery_power_invert: "Invertir signo de la batería", l_battery_charge_entity: "Carga de batería",
    l_battery_discharge_entity: "Descarga de batería", l_battery_soc_entity: "Carga de la batería (%)", l_home_entity: "Consumo de la casa (opcional)", l_max_power: "Potencia máxima (W)",
    l_solar_name: "Nombre del sol", l_grid_name: "Nombre de la red", l_home_name: "Nombre de la casa", l_battery_name: "Nombre de la batería",
    l_tariff: "Tipo de tarifa", l_price_peak: "Punta", l_price_flat: "Llano", l_price_valley: "Valle",
    l_buy_price_entity: "Sensor del precio de compra", l_buy_price: "Precio fijo de compra", l_sell_price_entity: "Sensor del precio de venta", l_sell_price: "Precio fijo de venta", l_currency: "Moneda",
    l_show_cost: "Mostrar el precio en la tarjeta", l_default_view: "Vista al abrir", l_updated_entity: "Sensor para «Actualizado»",
    desc_energy: "Potencia viva con brillo, partículas y gráfico de 24 h. Al tocar: historial a pantalla completa.",
    desc_battery: "Batería con nivel líquido animado, estado y autonomía. Al tocar: historial a pantalla completa.",
    desc_flow: "Río de energía: de dónde viene y adónde va, cuánto pagas y cuánto ahorras.",
    desc_health: "Salud de la batería: SOH, ciclos, equilibrio de celdas, temperaturas y corriente, con avisos.",
  },
  ca: {
    err_power: 'Indica "entity" (un sensor de potència en W o kW)', err_soc: "Indica \"entity\" (l'estat de càrrega de la bateria en %)",
    err_health: "Indica com a mínim soh_entity, cell_voltage_min_entity/cell_voltage_max_entity, cell_temp_max_entity o cell_entities",
    err_flow: "Indica com a mínim solar_entity, grid_buy_entity / grid_entity o la bateria", not_found: "No trobada: {id}",
    td_peak: "punta", td_flat: "pla", td_valley: "vall", px_cheap: "barata", px_normal: "normal", px_dear: "cara",
    t_cost_today: "El que ha costat avui", t_income_today: "El que has cobrat avui", t_value_today: "El que valdria aquesta energia comprada a la xarxa",
    idle: "En repòs", today_b: "Avui <b>{e}</b>", tp_title_plain: "Llum a {px}", tp_title: "Llum en {p} a {px}", tp_rate: " · ara costa {r} per hora",
    battery: "Bateria", charging: "Carregant", discharging: "Descarregant", full: "Plena", empty: "Buida",
    t_bat_saved: "El que t'ha estalviat avui la bateria (calculat pel Riu d'energia)", bat_save_short: "estalvi ", bat_save_today: "Avui ha estalviat ",
    upd_now: "Actualitzat ara mateix", upd_min: "Actualitzat fa {n} min", upd_at: "Actualitzat a les {t}", upd_on: "Actualitzat el {wd} {t}",
    rg_6h: "6 h", rg_24h: "24 h", rg_7d: "7 dies", rg_30d: "30 dies", rg_today: "Avui", rg_yday: "Ahir",
    rl_6h: "les últimes 6 hores", rl_24h: "les últimes 24 hores", rl_7d: "els últims 7 dies", rl_30d: "els últims 30 dies",
    rs_today: "avui", rs_yday: "ahir", rs_7d: "en 7 dies", rs_30d: "en 30 dies",
    rc_today: "Avui", rc_yday: "Ahir", rc_7d: "En els últims 7 dies", rc_30d: "En els últims 30 dies",
    now_c: "Ara", peak_24h: "pic 24 h {p}", full_in: "Plena en {d} · {t}", empty_in: "Buida en {d} · {t}",
    err_nostats_flow: "Per veure 7 o 30 dies, els sensors de potència necessiten estadístiques a llarg termini (<b>state_class: measurement</b>). Mentrestant, prova amb «Avui» o «Ahir».",
    err_nostats: "Aquest sensor no té estadístiques a llarg termini. Per veure 30 dies necessita <b>state_class: measurement</b> al sensor. Prova amb 7 dies o 24 h.",
    err_hist: "No s'ha pogut carregar l'historial.", err_show: "No s'ha pogut mostrar l'historial.",
    at_t: "a les {t}", on_wd_at: "el {wd} {d} a les {t}", pct_same: ", pràcticament igual que en el període anterior", pct_vs: ", {p} respecte al període anterior",
    calculating: "Calculant…", hero_saved: "estalviats {r}", hero_extra: "de més {r}", hero_self: "d'autosuficiència {r}", balance: "Balanç", self_suff: "Autosuficiència",
    s_solar: "Sol", s_bat: "Bateria", s_grid: "Xarxa", s_home: "Casa", sold: "Venut",
    no_energy: "Encara no hi ha dades d'energia per a aquest període.", from_solar: "del sol", from_bat: "de la bateria", from_grid: "de la xarxa", and_: " i ",
    fl_used: "{R} la teva casa ha fet servir <b>{e}</b>{list}.", fl_paid: " Has pagat <b>{c}</b> per {e} de la xarxa{sold}.", fl_sold: " i has cobrat <b>{i}</b> per {e} venuts",
    fl_base: " Sense plaques ni bateria hauries pagat <b>{m}</b>", fl_bat_save: "; la bateria t'ha estalviat <b>{m}</b>.",
    fl_bat_neg: ". La bateria encara no compensa el que va costar carregar-la ({m}): ho recupera quan la fas servir en les hores cares.",
    fl_self: " Autosuficiència del <b>{n} %</b>.",
    hint_price1: "Per veure quant pagues i quant estalvies, afegeix el <b>preu de la llum</b> a l'editor de la targeta: preu fix, 3 trams (punta, pla i vall) o el teu sensor de PVPC.",
    money: "Diners", bought: "Comprat", no_sell_price: "sense preu de venda", sold_minus_bought: "venut − comprat", bat_saving: "Estalvi bateria", still_recovering: "encara recuperant la càrrega",
    vs_none: "respecte a no tenir-ne", solar_saving: "Estalvi sol", use_and_sale: "consum i venda", no_install: "Sense instal·lació", would_pay: "el que hauries pagat",
    fl_avg_below: "Has comprat a <b>{a}</b> de mitjana, per sota del preu mitjà del període ({p}): la llum que compres arriba en hores més barates.",
    fl_avg_above: "Has comprat a <b>{a}</b> de mitjana, per sobre del preu mitjà del període ({p}).",
    by_period_buy: "El que compres per tram", fl_all_valley: "{R} tot ha estat {v} (cap de setmana o festiu nacional): {e} comprats a {m}.",
    fl_good: "Bé: el <b>{n} %</b> del que compres és en vall, l'hora més barata.",
    fl_peak: "El <b>{n} %</b> del que compres és en punta. Si la bateria en guarda més per a les 10–14 h i 18–22 h entre setmana, estalviaràs més.",
    fl_valley: "El <b>{n} %</b> del que compres és en vall.",
    where_from: "D'on surt l'energia de casa teva", saving: "Estalvi", money_day: "Diners al llarg del dia", saving_day: "Estalvi per dia",
    best_day: "Millor dia: <b>{d}</b> amb {m} estalviats.", price: "Preu de la llum", cheapest: "Més barata {w1} ({p1}), més cara {w2} ({p2}).",
    solar_use: "Sol i consum", production: "Producció", summary: "Resum", total_saving: "Estalvi total", sum_save_s: "{r} · sense instal·lació {m}",
    bought_sold: "comprat {c} · venut {i}", bat_home: "Bateria → casa", pct_home: "{n} % del que fa servir casa teva", self_s: "de la casa sense xarxa",
    self_use: "Autoconsum", self_use_s: "del sol fet servir a casa", solar_prod: "Producció solar", home_use: "Consum de la casa", bat_s: "carregada · descarregada {e}",
    eq_cycles: "Cicles equivalents", capacity_n: "capacitat {n} kWh",
    hint_price2: "Per veure aquí <b>quant pagues, quant cobres i quant t'estalvia la bateria</b>, afegeix els teus preus a l'editor de la targeta (secció «Preu de la llum»): preu fix, 3 trams (punta, pla i vall) o el teu sensor de PVPC.",
    approx: "Calculat amb mitjanes horàries de les estadístiques de Home Assistant: el repartiment entre fluxos és aproximat.",
    p_solar: "En {r} s'han produït <b>{e}</b>{pct}.", p_consumption: "En {r} s'han consumit <b>{e}</b>{pct}.", p_charge: "En {r} s'han carregat <b>{e}</b>{pct}.",
    p_discharge: "En {r} s'han descarregat <b>{e}</b>{pct}.", p_grid_buy: "En {r} s'han comprat a la xarxa <b>{e}</b>{pct}.", p_grid_sell: "En {r} s'han venut a la xarxa <b>{e}</b>{pct}.",
    p_generic: "En {r} s'han mesurat <b>{e}</b>{pct}.",
    peak_at: " Pic de <b>{p}</b> {w}.", cost_was: " Ha costat <b>{m}</b>{avg}.", avg_s: "{a} de mitjana", earned: " Has cobrat <b>{m}</b>.",
    value_was: " Comprada a la xarxa, aquesta energia hauria costat <b>{m}</b>.",
    energy: "Energia", prev_e: "anterior {e}", cost: "Cost", income: "Ingressos", value: "Valor", peak: "Pic", average: "Mitjana", active_time: "Temps actiu", above: "per sobre de {p}", prev: "Anterior",
    e_day: "Energia per dia", e_hour: "Energia per hora", e_15: "Energia cada 15 min", e_slot: "Energia per franja",
    best_day_e: "Millor dia: <b>{t}</b> amb {e}.", best_slot: "Millor franja: <b>{t}</b> amb {e}.", power: "Potència", prev_period: "Període anterior", by_period: "Per tram",
    p_all_valley: "Tot en {v} (cap de setmana o festiu nacional): {e} per {m}.",
    hint_price3: "Per veure aquí el que costa, configura el <b>preu de la llum</b> a la teva targeta «Riu d'energia» (serveix per a totes) o a l'editor d'aquesta targeta.",
    b_stable: "En {r} s'ha mantingut estable", b_up: "En {r} ha pujat del {a} % al {b} %", b_down: "En {r} ha baixat del {a} % al {b} %", b_min: "; mínim <b>{n} %</b> {w}.",
    b_inout: " Ha carregat <b>{a}</b> i descarregat <b>{b}</b>.", min: "Mínim", max: "Màxim", charged: "Carregat", discharged: "Descarregat", saving_today: "Estalvi avui",
    per_flow: "segons el teu Riu d'energia", reserve_ref: "reserva", charge: "Càrrega", discharge: "Descàrrega", soc_title: "Estat de càrrega", bat_power: "Potència de la bateria",
    charged_f: "Carregada", discharged_f: "Descarregada",
    hint_bat: "Afegeix <b>charge_entity</b> i <b>discharge_entity</b> (o <b>power_entity</b>) per veure la potència de càrrega i descàrrega, i la capacitat útil per a una autonomia més precisa.",
    no_data_period: "Sense dades en aquest període.", no_data: "Sense dades.",
    lvl_0: "Òptim", lvl_1: "Atenció", lvl_2: "Revisar",
    ck_delta2: "Cel·les molt desequilibrades (Δ {n} mV)", ck_delta1: "Desequilibri moderat entre cel·les (Δ {n} mV)", ck_delta0: "Cel·les equilibrades (Δ {n} mV)",
    ck_vlow: "Cel·la baixa: {v} V (per sota de {l} V)", ck_vhigh: "Cel·la alta: {v} V (per sobre de {l} V)", ck_hot2: "Temperatura alta: {t} °C", ck_hot1: "Temperatura elevada: {t} °C",
    ck_cold2: "Per sota de {l} °C: no s'ha de carregar ({t} °C)", ck_cold1: "Cel·les fredes ({t} °C): la càrrega pot anar limitada", ck_temp0: "Temperatura correcta ({a}–{b} °C)",
    ck_alarm: "Alarma del BMS: {name} ({state})", ck_alarm0: { one: "Cap alarma del BMS ({n} vigilada)", other: "Cap alarma del BMS ({n} vigilades)" },
    ck_mod_off: { one: "{n} mòdul desconnectat", other: "{n} mòduls desconnectats" }, ck_blk_c: { one: "{n} mòdul bloquejant la càrrega", other: "{n} mòduls bloquejant la càrrega" },
    ck_blk_d: { one: "{n} mòdul bloquejant la descàrrega", other: "{n} mòduls bloquejant la descàrrega" }, ck_mod_on: { one: "{n} mòdul en línia, cap bloquejat", other: "{n} mòduls en línia, cap bloquejat" },
    ck_lowv: "Tensió a prop del límit baix ({v} V / {l} V)", ck_soh0: "Salut {n} %: bona", ck_soh1: "Salut {n} %: degradació apreciable", ck_soh2: "Salut {n} %: capacitat molt reduïda",
    soh_l: "salut", soc_l: "càrrega", cells: "Cel·les", temperature: "Temperatura", health_name: "Salut de la bateria",
    cycles_n: { one: "{n} cicle", other: "{n} cicles" }, soc_n: "càrrega {n} %", hi_lo: "Més alta: {a} · més baixa: {b}", hot_cold: "Més calenta: {a} · més freda: {b}",
    t_hot: "Calenta", t_cold: "Freda", t_cool: "Fresca", t_ok: "Correcta", pack: "Pack", cap_s: "Cap.", modules_n: { one: "{n} mòdul", other: "{n} mòduls" },
    alarms_n: { one: "{n} alarma", other: "{n} alarmes" }, no_alarms: "Cap alarma", cell_n: "Cel·la {i}: {v} V", warnings_n: { one: "{n} avís", other: "{n} avisos" }, all_ok: "Tot en ordre",
    checks: "Comprovacions", not_enough: "No hi ha prou dades.", h_ins: "En {r} {list}.", h_delta: "la diferència més gran entre cel·les va ser de <b>{n} mV</b> {w}",
    h_tmax: "la temperatura va arribar a <b>{t} °C</b>", h_tmin: "va baixar fins a <b>{t} °C</b>", h_vlow: "la cel·la més baixa va marcar <b>{v} V</b>",
    max_s: "Màx", min_s: "Mín", cell_v: "Voltatge de les cel·les", cell_high: "Cel·la més alta", lower: "Més baixa", ref_warn: "atenció", ref_alert: "revisar", imbalance: "Desequilibri entre cel·les (mV)",
    ref_high: "alta", ref_cold: "freda", cell_hot: "Cel·la més calenta", colder: "Més freda", current_a: "Corrent (A)", health_s: "Salut", soh_title: "Salut (SOH)",
    cells_vs_avg: "Cada cel·la respecte a la mitjana", avg_now: "Mitjana {v} V · ara mateix",
    cur_limits: "Límits de corrent", cur_limits_s: "càrrega / descàrrega (CCL/DCL)", volt_limits: "Límits de tensió", now_v: "ara {v} V",
    extreme_v: "Cel·les extremes (V)", ext_low: "↓ {id} (més baixa)", extreme_t: "Cel·les extremes (°C)", ext_cold: "↓ {id} (més freda)",
    modules: "Mòduls", online_n: "{n} en línia", mod_s: "{a} fora · {b} bloquejant", capacity: "Capacitat", cap_of: "de {i} {u} instal·lats{k}",
    e_charged: "Energia carregada", lifetime: "total històric", e_discharged: "Energia descarregada", full_cycles: "≈ {n} cicles complets", alarms_t: "Alarmes ({n})",
    period_summary: "Resum del període", max_delta: "Δ màxim", lowest_cell: "Cel·la més baixa", max_temp: "Temp. màxima", min_temp: "Temp. mínima", max_charge: "Càrrega màx.", max_discharge: "Descàrrega màx.",
    cycles: "Cicles", est_cycles: "estimats per l'energia descarregada",
    energy_name: "Energia", calm: "Tot en calma: ara mateix no es mou energia.", see_stats: "Veure estadístiques d'energia i diners", see_detail: "Veure detall",
    no_flow: "Ara mateix no es mou energia.", w_solar: "sol", w_bat: "bateria", w_grid: "xarxa",
    say_today: "Avui la casa ha fet servir {e}", say_now: "La casa fa servir {e}", sold_e: "venut {e}", selling_e: "vens {e}", charged_e: "carregat {e}", charging_e: "carregant {e}",
    say_period: "llum en {p} {px}", say_price: "llum a {px}", say_self: "autosuficiència {n}",
    tip_solar: "{n} % del que dona el sol", tip_bat: "{n} % del que lliura la bateria", tip_grid: "{n} % del que arriba de la xarxa",
    bal_today: "Balanç avui", bought_today: "Comprat avui", sold_today: "Venut avui", money_title: "Comprat {c} · venut {i}",
    tap_money: "Toca per veure el que pagues i el que estalvies", add_price: "Posa el preu de la llum per veure-ho en diners", set_price: "Posar el preu",
    o_history: "Obrir l'historial", o_kind_solar: "Solar", o_kind_consumption: "Consum", o_kind_charge: "Càrrega de bateria", o_kind_discharge: "Descàrrega de bateria",
    o_kind_grid_buy: "Compra a la xarxa", o_kind_grid_sell: "Venda a la xarxa", o_kind_generic: "Genèric", o_soc: "Càrrega",
    sec_pack: "Pack i capacitat", sec_thresholds: "Llindars", sec_names: "Noms i avançat",
    o_fixed: "Preu fix", o_td: "3 trams: punta, pla i vall", o_sensor: "Preu que canvia durant el dia (sensor: PVPC, Octopus…)", o_inherit: "La de la casa (ajustos de WOW Cards)",
    tt_td: "3 trams (punta {p} · pla {f} · vall {v} {c}/kWh)", tt_sensor: "preu per hores ({id})", tt_fixed: "preu fix de {px}", tt_tou: "per hores ({p} {c}/kWh)", o_tou: "Per hores (el seu propi horari)",
    h_tariff_tou: "Les seves hores són al YAML (tou). Per a tota la casa, posa-les als ajustos de WOW Cards.",
    h_cap_manual_auto: "Manual. Si ho deixes buit faré servir {k} kWh ({ah} Ah × {v} V de la teva bateria).", h_cap_manual: "Manual: Ah instal·lats × tensió nominal ÷ 1000.",
    h_cap_auto: "Automàtic: {k} kWh ({ah} Ah × {v} V, llegit de la teva bateria). Escriu un valor només si en vols un altre.",
    h_cap_none: "Deixa-ho buit perquè es calculi sola si la teva bateria publica els Ah instal·lats. Si no, escriu-la: Ah × tensió nominal ÷ 1000 (p. ex. {ex}).",
    h_cost_always: " En obrir la targeta (vista completa) es veu sempre.", h_cost_hidden: "Amagat a la targeta.",
    h_cost_flow: "Mostra els diners d'avui a la targeta i el tram d'ara. El preu és el de la casa, als ajustos de WOW Cards.",
    h_cost_bat: "Mostra el que t'ha estalviat avui la bateria, amb el mateix càlcul que el teu Riu d'energia.",
    h_cost_bat_none: "Posa el preu de la llum als ajustos de WOW Cards per veure el que t'estalvia la bateria.",
    h_cost_own: "Fa servir la seva pròpia tarifa: {t}.", h_cost_shared: "Fa servir el preu de la casa: {t}.",
    h_cost_none: "Encara no hi ha preu de la llum: posa'l per a tota la casa als ajustos de WOW Cards, o tria'n un aquí.",
    h_reserve: "El % mínim que l'inversor deixa sempre a la bateria i no gasta (a Victron: ESS → «SOC mínim»). Es marca a la gràfica i serveix per calcular quant de temps et queda. Si no ho saps, deixa-ho buit.",
    h_tariff_td: "Horari de la 2.0TD: punta 10–14 h i 18–22 h, pla 8–10 h, 14–18 h i 22–24 h, vall 0–8 h. Caps de setmana i festius nacionals, tot vall.",
    h_currency: "Per defecte {c}.",
    h_counter: "Aquest sensor és un comptador d'energia (kWh): el converteixo a potència jo sol. Si tens el de potència (W), és més precís i respon a l'instant.",
    h_home_entity: "Si ho deixes buit es calcula amb la resta de fluxos.",
    h_buy_price_entity: "Si el teu preu canvia al llarg del dia, tria'n el sensor: PVPC, Octopus, Tibber, Nord Pool o el del teu país. Si no, deixa això buit i posa un preu fix.",
    h_buy_price: "El que pagues per cada kWh que compres (amb impostos, si ho vols veure com a la factura).",
    h_sell_price: "El que et paguen per l'energia que vens (compensació d'excedents).", h_energy_entity: "Si ho deixes buit es calcula integrant la potència des de mitjanit.",
    h_power_entity: "Fes servir això o càrrega i descàrrega per separat.", h_updated_entity: "Buit: es fa servir la dada més recent de tots els sensors de la targeta.",
    h_layout: "Automàtic canvia sol en fer la targeta més alta o més baixa. Si en tries un de fix i ja has canviat la mida a mà, ajusta-ho també a la pestanya Disseny.",
    dev_title: "Format per dispositiu", o_same_layout: "Igual que «Format»", l_layout_phone: "Telèfon", l_layout_tablet: "Tauleta", l_layout_desktop: "Escriptori",
    h_layout_phone: "Ara mateix ets a: {d}. Telèfon < 600 px; tauleta fins a 1200 px o pantalla tàctil; escriptori a partir d'aquí.",
    h_layout_desktop: "Perquè l'alçada també canviï, deixa la mida de la targeta sense tocar a la pestanya Disseny.",
    o_auto_height: "Automàtic (segons l'alçada)", o_small: "Petita · 2 files", o_medium: "Mitjana · 3 files", o_large: "Gran · 4 files", o_compact2: "Compacta · 2 files", o_dial: "Dial · 4 files",
    l_entity: "Entitat", l_kind: "Tipus", l_color: "Color (#hex)", l_invert: "Invertir el signe", l_energy_entity: "Energia d'avui (kWh, opcional)", l_idle_threshold: "Llindar de repòs (W)",
    l_max: "Potència màxima de l'anell (W)", l_hours_to_show: "Hores del minigràfic", l_default_range: "Rang en obrir", l_tap_action: "En tocar",
    l_charge_entity: "Potència de càrrega", l_discharge_entity: "Potència de descàrrega", l_power_entity: "Potència amb signe (+ càrrega)", l_power_invert: "Invertir el signe de la potència",
    l_capacity_kwh: "Capacitat útil (kWh)", l_reserve: "Reserva (%)", l_decimals: "Mostrar decimals",
    l_chemistry: "Química", l_soh_entity: "Salut (SOH)", l_soc_entity: "Estat de càrrega (SOC)", l_cycles_entity: "Cicles", l_cell_voltage_min_entity: "Voltatge mínim de cel·la",
    l_cell_voltage_max_entity: "Voltatge màxim de cel·la", l_cell_voltage_delta_entity: "Diferència entre cel·les", l_cell_voltage_min_id_entity: "ID de la cel·la més baixa", l_cell_voltage_max_id_entity: "ID de la cel·la més alta",
    l_cell_temp_min_entity: "Temperatura mínima de cel·la", l_cell_temp_max_entity: "Temperatura màxima de cel·la", l_cell_temp_min_id_entity: "ID de la cel·la més freda", l_cell_temp_max_id_entity: "ID de la cel·la més calenta",
    l_temp_entities: "Altres temperatures", l_voltage_entity: "Tensió del pack", l_current_entity: "Corrent", l_capacity_entity: "Capacitat restant (Ah)",
    l_installed_capacity_entity: "Capacitat instal·lada (Ah)", l_nominal_voltage: "Tensió nominal (V)",
    l_charged_energy_entity: "Energia carregada total", l_discharged_energy_entity: "Energia descarregada total", l_charge_current_limit_entity: "Límit de càrrega (CCL)",
    l_discharge_current_limit_entity: "Límit de descàrrega (DCL)", l_charge_voltage_limit_entity: "Límit de tensió de càrrega (CVL)", l_low_voltage_limit_entity: "Límit de tensió baixa",
    l_modules_online_entity: "Mòduls en línia", l_modules_offline_entity: "Mòduls fora de línia", l_modules_blocking_charge_entity: "Mòduls que bloquegen la càrrega",
    l_modules_blocking_discharge_entity: "Mòduls que bloquegen la descàrrega", l_alarm_entities: "Alarmes", bh_fill: "Omple tots els camps amb la teva bateria:", bh_btn: "{d} · {n} camps", bh_done: "S'han omplert {n} camps des de {d}. Revisa'ls a sota.", l_compact_value: "Número gran de la versió petita",
    l_delta_warn: "Δ atenció (mV)", l_delta_alert: "Δ revisar (mV)", l_temp_warn: "Temp. atenció (°C)", l_temp_alert: "Temp. revisar (°C)", l_cold_warn: "Fred atenció (°C)",
    l_cold_alert: "Fred revisar (°C)", l_soh_warn: "SOH atenció (%)", l_soh_alert: "SOH revisar (%)",
    l_solar_entity: "Producció solar", l_grid_entity: "Xarxa amb signe (+ compra)", l_grid_invert: "Invertir el signe de la xarxa", l_grid_buy_entity: "Compra a la xarxa", l_grid_sell_entity: "Venda a la xarxa",
    l_battery_power_entity: "Bateria amb signe (+ càrrega)", l_battery_power_invert: "Invertir el signe de la bateria", l_battery_charge_entity: "Càrrega de bateria",
    l_battery_discharge_entity: "Descàrrega de bateria", l_battery_soc_entity: "Càrrega de la bateria (%)", l_home_entity: "Consum de la casa (opcional)", l_max_power: "Potència màxima (W)",
    l_solar_name: "Nom del sol", l_grid_name: "Nom de la xarxa", l_home_name: "Nom de la casa", l_battery_name: "Nom de la bateria",
    l_tariff: "Tipus de tarifa", l_price_peak: "Punta", l_price_flat: "Pla", l_price_valley: "Vall",
    l_buy_price_entity: "Sensor del preu de compra", l_buy_price: "Preu fix de compra", l_sell_price_entity: "Sensor del preu de venda", l_sell_price: "Preu fix de venda", l_currency: "Moneda",
    l_show_cost: "Mostrar el preu a la targeta", l_default_view: "Vista en obrir", l_updated_entity: "Sensor per a «Actualitzat»",
    desc_energy: "Potència en directe amb brillantor, partícules i gràfic de 24 h. En tocar: historial a pantalla completa.",
    desc_battery: "Bateria amb nivell líquid animat, estat i autonomia. En tocar: historial a pantalla completa.",
    desc_flow: "Riu d'energia: d'on ve i on va, quant pagues i quant estalvies.",
    desc_health: "Salut de la bateria: SOH, cicles, equilibri de cel·les, temperatures i corrent, amb avisos.",
  },
};
const T = (lg, k, v) => WI.t(E_I18N, lg, k, v);

const HR = 3600e3, DAY = 864e5, MIN = 60e3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const num = (v) => (v === undefined || v === null || v === "" || isNaN(Number(v)) ? null : Number(v));
const UNIT_F = { w: 1, kw: 1e3, mw: 1e6, gw: 1e9 };
const unitFactor = (u) => UNIT_F[String(u || "W").toLowerCase()] ?? 1;
/* Energy counters (kWh) are converted to power by differencing. */
const ENERGY_F = { wh: 1, kwh: 1e3, mwh: 1e6 };
const isEnergyState = (st) => !!st && (String(st.attributes?.unit_of_measurement || "").toLowerCase() in ENERGY_F || st.attributes?.device_class === "energy");
const energyF = (st) => ENERGY_F[String(st?.attributes?.unit_of_measurement || "kWh").toLowerCase()] ?? 1e3;

/* Usable capacity: configured, or derived from BMS sensors (installed Ah x nominal voltage). */
function wowCap(hass, c) {
  const man = Number(c?.capacity_kwh);
  if (man > 0) return { kwh: man, src: "manual" };
  const st = hass?.states || {}, ids = Object.keys(st);
  const seeds = [c?.installed_capacity_entity, c?.battery_soc_entity, c?.soc_entity, c?.entity, c?.battery_power_entity, c?.power_entity, c?.soh_entity].filter(Boolean);
  let ahId = c?.installed_capacity_entity && st[c.installed_capacity_entity] ? c.installed_capacity_entity : null;
  for (const sd of seeds) {
    if (ahId) break;
    const m = sd.match(/^(.*battery_)/) || sd.match(/^(.*_)[^_]+$/);
    if (!m) continue;
    ahId = ids.find((i) => i.startsWith(m[1]) && /installed_capacity/.test(i) && !/energy/.test(i)) || null;
  }
  if (!ahId) { const all = ids.filter((i) => i.startsWith("sensor.") && /installed_capacity/.test(i) && !/energy/.test(i)); if (all.length === 1) ahId = all[0]; }
  const ah = ahId ? num(st[ahId]?.state) : null;
  if (!ah || ah <= 0) return { kwh: null, src: "none" };
  let v = Number(c?.nominal_voltage) || null;
  if (!v) {
    const pre = ahId.match(/^(.*battery_)/)?.[1], vid = pre ? ids.find((i) => i === `${pre}voltage`) : null, pv = vid ? num(st[vid]?.state) : null;
    v = pv ? [12.8, 25.6, 48, 51.2].reduce((a, b) => (Math.abs(b - pv) < Math.abs(a - pv) ? b : a)) : 51.2;
  }
  return { kwh: (ah * v) / 1000, ah, v, src: "auto", id: ahId };
}

/* Time-of-use tariffs (`tou`, and the Spanish 2.0TD): one schedule in wow-core, cached per price object. */
const TOU = globalThis.__wowTariff, TOU_C = new WeakMap();
const touOf = (p) => { if (!p || typeof p !== "object") return null; let u = TOU_C.get(p); if (u === undefined) TOU_C.set(p, (u = TOU.of(p))); return u; };
const touKey = (u, t) => TOU.key(u, TOU.at(u, t));
const touKeys = (u) => (u.n === 2 ? ["peak", "valley"] : ["peak", "flat", "valley"]);
/* Period name: Italy's are F1, F2 and F3; the others peak, standard, off-peak in the card's language. */
const touName = (u, k, tr) => (u.tpl === "it" ? `F${["peak", "flat", "valley"].indexOf(k) + 1}` : tr(`td_${k}`));
/* Energy bought in the dearer periods (all but the cheapest), to tell "all off-peak" days apart. */
const dearWh = (per) => Object.keys(per).filter((k) => k !== "valley" && per[k] && typeof per[k] === "object").reduce((s, k) => s + (per[k].wh || 0), 0);
/* ---------- Shared tariff: published by the energy flow card, consumed by the other cards ---------- */
const PRICE_KEYS = ["tariff", "buy_price", "buy_price_entity", "price_peak", "price_flat", "price_valley", "tou", "sell_price", "sell_price_entity", "currency"];
const okN = (x) => x !== undefined && x !== null && x !== "" && !isNaN(Number(x));
function wowOwnPrice(c) {
  if (!c || c.tariff === "inherit") return null;
  const p = {};
  PRICE_KEYS.forEach((k) => { if (c[k] !== undefined && c[k] !== "") p[k] = c[k]; });
  const tf = p.tariff || (p.buy_price_entity ? "sensor" : okN(p.price_peak) || okN(p.price_flat) || okN(p.price_valley) ? "2.0td" : "fixed");
  p.tariff = tf;
  const has = tf === "sensor" ? !!p.buy_price_entity || okN(p.buy_price) : tf === "2.0td" || tf === "tou" ? TOU.ok(TOU.of(p)) : okN(p.buy_price);
  return has ? p : null;
}
const WOW_LS = { price: "wow-energy-price", day: "wow-energy-day" };
const lsGet = (k) => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage not available */ } };
function wowSharePrice(c) {
  const p = wowOwnPrice(c);
  if (!p || homePrice()) return;
  const prev = JSON.stringify(window.__wowPrice || null), now = JSON.stringify(p);
  window.__wowPrice = p;
  if (prev !== now) { lsSet(WOW_LS.price, p); window.dispatchEvent(new CustomEvent("wow-price")); }
  globalThis.__wowSettings.migrate();
}
/* The home's electricity price (WOW Cards settings, the same on every device), if set. */
const homePrice = () => { const p = globalThis.__wowSettings.home?.price; return p && typeof p === "object" ? wowOwnPrice(p) : null; };
/* What older versions shared from the Energy Flow card, in this browser only. */
const legacyPrice = () => window.__wowPrice || lsGet(WOW_LS.price);
const stripPrice = (c) => { const o = { ...c }; PRICE_KEYS.forEach((k) => delete o[k]); return o; };
/* Tariff used by a card: its own, else the home's, else the one an older version left in this browser. */
function wowPriceCfg(c) {
  const own = wowOwnPrice(c);
  if (own) return { ...own, src: "own" };
  const home = homePrice();
  if (home) return { ...home, src: "home" };
  const sh = legacyPrice();
  return sh ? { ...sh, src: "shared" } : null;
}
/* The Energy Flow card's own price was always the home's: the home settings win, and its own is only kept
   (and shared in this browser, to be moved to the home by an admin) while the home has none. */
const flowPrice = (c) => homePrice() || wowOwnPrice(c);
/* Price per kWh at time t. get(id) returns the price sensor value (already per kWh). */
function wowPx(p, t, kind = "buy", get) {
  if (!p) return null;
  if (kind === "sell") { const v = p.sell_price_entity && get ? get(p.sell_price_entity, t) : null; return v !== null && v !== undefined && !isNaN(v) ? v : okN(p.sell_price) ? Number(p.sell_price) : null; }
  const u = touOf(p);
  if (u) return TOU.px(u, t);
  if (p.tariff === "sensor" && p.buy_price_entity && get) { const v = get(p.buy_price_entity, t); if (v !== null && v !== undefined && !isNaN(v)) return v; }
  return okN(p.buy_price) ? Number(p.buy_price) : null;
}
/* Average price between a and b (sampled every 15 min to honour tariff period changes). */
function wowPxAvg(p, a, b, kind, get) {
  if (!p || b <= a) return null;
  let s = 0, n = 0;
  for (let t = a + 7.5 * MIN; t < b; t += 15 * MIN) { const v = wowPx(p, t, kind, get); if (v !== null) { s += v; n++; } }
  if (!n) { const v = wowPx(p, (a + b) / 2, kind, get); return v; }
  return s / n;
}
/* Daily summary from the energy flow card (battery savings, balance, ...) so other cards report consistent figures. */
function wowShareDay(T) {
  const d = { day: startOfDay(Date.now()), at: Date.now(), bat: T.bat, save: T.save, balance: T.balance, cost: T.cost, income: T.income };
  window.__wowDay = d; lsSet(WOW_LS.day, d);
  window.dispatchEvent(new CustomEvent("wow-day"));
}
function wowDay() {
  const d = window.__wowDay || lsGet(WOW_LS.day);
  return d && d.day === startOfDay(Date.now()) && Date.now() - d.at < 40 * MIN ? d : null;
}
/* show_cost: false hides cost on the card only; the full-screen view always shows it. */
const showCost = (c) => c?.show_cost !== false;
/* How money is interpreted for each sensor role. */
const COST_ROLE = { grid_buy: "cost", consumption: "value", generic: "cost", solar: "value", discharge: "value", grid_sell: "income", charge: null };
const TD_COL = { peak: "251,113,133", flat: "251,191,36", valley: "74,222,128" };

const KINDS = {
  solar: { c1: "#FFC23D", c2: "#FF7A00", dir: "down", icon: "solar" },
  consumption: { c1: "#A78BFA", c2: "#6366F1", dir: "up", icon: "consumption" },
  charge: { c1: "#4ADE80", c2: "#10B981", dir: "up", icon: "charge" },
  discharge: { c1: "#38BDF8", c2: "#0284C7", dir: "down", icon: "discharge" },
  grid_buy: { c1: "#FB7185", c2: "#E11D48", dir: "down", icon: "grid_buy" },
  grid_sell: { c1: "#BEF264", c2: "#16A34A", dir: "up", icon: "grid_sell" },
  generic: { c1: "#93C5FD", c2: "#3B82F6", dir: "up", icon: "generic" },
};
function detectKind(s) {
  s = (s || "").toLowerCase();
  if (/discharg|descarg/.test(s)) return "discharge";
  if (/charg|carga/.test(s)) return "charge";
  if (/sell|export|vend|inyec|feed/.test(s)) return "grid_sell";
  if (/buy|import|compra|grid|red\b/.test(s)) return "grid_buy";
  if (/sun|solar|pv|fotov|panel/.test(s)) return "solar";
  if (/consum|load|house|casa|hogar/.test(s)) return "consumption";
  return "generic";
}
const rgbOf = (hex) => { const h = hex.replace("#", ""); return [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16)).join(","); };
const SOC_STOPS = [[0, [239, 68, 68]], [18, [249, 115, 22]], [40, [250, 204, 21]], [65, [163, 230, 53]], [100, [52, 211, 153]]];
function stopRgb(stops, v) {
  v = clamp(v ?? stops[0][0], stops[0][0], stops[stops.length - 1][0]);
  for (let i = 1; i < stops.length; i++) {
    if (v <= stops[i][0]) {
      const [a, ca] = stops[i - 1], [b, cb] = stops[i], k = (v - a) / (b - a || 1);
      return ca.map((c, j) => Math.round(c + (cb[j] - c) * k)).join(",");
    }
  }
  return stops[stops.length - 1][1].join(",");
}
const TEMP_STOPS = [[-10, [129, 140, 248]], [5, [56, 189, 248]], [15, [52, 211, 153]], [30, [163, 230, 53]], [40, [250, 204, 21]], [48, [249, 115, 22]], [60, [239, 68, 68]]];
const tempRgb = (t) => stopRgb(TEMP_STOPS, t);
function socRgb(s) {
  s = clamp(s ?? 0, 0, 100);
  for (let i = 1; i < SOC_STOPS.length; i++) {
    if (s <= SOC_STOPS[i][0]) {
      const [a, ca] = SOC_STOPS[i - 1], [b, cb] = SOC_STOPS[i], k = (s - a) / (b - a);
      return ca.map((c, j) => Math.round(c + (cb[j] - c) * k)).join(",");
    }
  }
  return SOC_STOPS[SOC_STOPS.length - 1][1].join(",");
}

/* ---------- formatting ---------- */
const fnum = (v, d, lang) => (v === null || v === undefined || isNaN(v) ? "–" : Number(v).toLocaleString(lang, { minimumFractionDigits: d, maximumFractionDigits: d }));
function fP(w, lang) {
  if (w === null || w === undefined || isNaN(w)) return { v: "–", u: "W" };
  const a = Math.abs(w);
  if (a < 1000) return { v: fnum(Math.round(w), 0, lang), u: "W" };
  return { v: fnum(w / 1000, a < 10000 ? 2 : 1, lang), u: "kW" };
}
const fPs = (w, lang) => { const p = fP(w, lang); return `${p.v} ${p.u}`; };
function fE(wh, lang) {
  if (wh === null || wh === undefined || isNaN(wh)) return "–";
  const a = Math.abs(wh);
  if (a < 1000) return `${fnum(Math.round(wh), 0, lang)} Wh`;
  return `${fnum(wh / 1000, a < 10000 ? 2 : 1, lang)} kWh`;
}
function fDur(ms) {
  const m = Math.max(0, Math.round(ms / MIN));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return m % 60 ? `${h} h ${String(m % 60).padStart(2, "0")} min` : `${h} h`;
}
const fTime = (t, lang) => WI.time(t, lang);
const fWd = (t, lang) => { const s = new Date(t).toLocaleDateString(lang, { weekday: "short" }).replace(".", ""); return s.charAt(0).toUpperCase() + s.slice(1); };
const fDay = (t, lang) => new Date(t).toLocaleDateString(lang, { day: "numeric", month: "short" }).replace(".", "");
const startOfDay = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const capFirst = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

/* ---------- data ---------- */
function parseHist(arr) {
  const out = [];
  for (const e of arr || []) {
    const t = e.lu != null ? e.lu * 1000 : e.lc != null ? e.lc * 1000 : Date.parse(e.last_updated || e.last_changed);
    if (!isNaN(t)) out.push([t, num(e.s !== undefined ? e.s : e.state)]);
  }
  return out.sort((a, b) => a[0] - b[0]);
}
async function fetchHistory(hass, ids, t0, t1) {
  const r = await hass.callWS({
    type: "history/history_during_period", start_time: new Date(t0).toISOString(), end_time: new Date(t1).toISOString(),
    entity_ids: ids, minimal_response: true, no_attributes: true, significant_changes_only: false,
  });
  const out = {};
  ids.forEach((id) => { out[id] = parseHist(r?.[id]); });
  return out;
}
async function fetchStats(hass, ids, t0, t1) {
  const r = await hass.callWS({
    type: "recorder/statistics_during_period", start_time: new Date(t0).toISOString(), end_time: new Date(t1).toISOString(),
    statistic_ids: ids, period: "hour", types: ["mean", "min", "max"],
  });
  const out = {};
  ids.forEach((id) => {
    out[id] = (r?.[id] || []).map((s) => [typeof s.start === "number" ? s.start : Date.parse(s.start), num(s.mean), num(s.min), num(s.max)]).sort((a, b) => a[0] - b[0]);
  });
  return out;
}
/* Time-weighted average per bucket (states hold until the next change). */
function resample(pts, t0, t1, n, nowT = Date.now()) {
  const w = (t1 - t0) / n, out = [];
  for (let k = 0; k < n; k++) out.push({ a: t0 + k * w, b: t0 + (k + 1) * w, t: t0 + (k + 0.5) * w, s: 0, d: 0, min: null, max: null });
  const end = Math.min(t1, nowT);
  for (let i = 0; i < pts.length; i++) {
    const v = pts[i][1];
    if (v === null) continue;
    let a = Math.max(pts[i][0], t0);
    const b = Math.min(i + 1 < pts.length ? pts[i + 1][0] : end, end);
    if (b <= a) continue;
    let k = Math.floor((a - t0) / w);
    while (a < b && k < n) {
      const e = Math.min(b, t0 + (k + 1) * w), o = out[k];
      if (e > a) { o.s += v * (e - a); o.d += e - a; if (o.min === null || v < o.min) o.min = v; if (o.max === null || v > o.max) o.max = v; }
      a = e; k++;
    }
  }
  return out.map((o) => ({ a: o.a, b: o.b, t: o.t, v: o.d > 0 ? o.s / o.d : null, min: o.min, max: o.max, wh: o.s / HR, d: o.d }));
}
function aggregate(bs, k) {
  if (!k || k <= 1) return bs;
  const out = [];
  for (let i = 0; i < bs.length; i += k) {
    const g = bs.slice(i, i + k), ok = g.filter((b) => b.v !== null);
    const mins = g.map((b) => b.min).filter((v) => v !== null), maxs = g.map((b) => b.max).filter((v) => v !== null);
    out.push({ a: g[0].a, b: g[g.length - 1].b, t: (g[0].a + g[g.length - 1].b) / 2,
      v: ok.length ? ok.reduce((s, b) => s + b.v, 0) / ok.length : null,
      min: mins.length ? Math.min(...mins) : null, max: maxs.length ? Math.max(...maxs) : null,
      wh: g.reduce((s, b) => s + (b.wh || 0), 0) });
  }
  return out;
}
function byDay(bs, days, now = Date.now()) {
  const first = startOfDay(now) - (days - 1) * DAY, out = [];
  for (let i = 0; i < days; i++) {
    const a = new Date(first); a.setDate(a.getDate() + i);
    const a0 = a.getTime(), b = new Date(a0); b.setDate(b.getDate() + 1);
    out.push({ a: a0, b: b.getTime(), t: a0 + 12 * HR, wh: 0, s: 0, n: 0, min: null, max: null, v: null });
  }
  for (const x of bs) {
    const o = out.find((d) => x.t >= d.a && x.t < d.b);
    if (!o) continue;
    o.wh += x.wh || 0;
    if (x.v !== null) { o.s += x.v; o.n++; }
    if (x.min !== null && (o.min === null || x.min < o.min)) o.min = x.min;
    if (x.max !== null && (o.max === null || x.max > o.max)) o.max = x.max;
  }
  out.forEach((o) => { o.v = o.n ? o.s / o.n : null; });
  return out;
}
const RANGES = {
  "6h": { ms: 6 * HR, n: 72, bar: 15 * MIN, src: "hist" },
  "24h": { ms: 24 * HR, n: 144, bar: HR, src: "hist" },
  "7d": { ms: 7 * DAY, bar: "day", days: 7, src: "stats", agg: 1 },
  "30d": { ms: 30 * DAY, bar: "day", days: 30, src: "stats", agg: 4 },
};
const FLOW_RANGES = {
  today: { key: "today", ms: DAY, bucket: "hour" },
  yday: { key: "yday", ms: DAY, bucket: "hour" },
  "7d": { key: "7d", ms: 7 * DAY, days: 7, bucket: "day" },
  "30d": { key: "30d", ms: 30 * DAY, days: 30, bucket: "day" },
};
async function loadFlow(card, rg) {
  const now = Date.now(), sod = startOfDay(now);
  let t0, t1 = now, S = null, approx = false;
  if (rg.key === "today") t0 = sod;
  else if (rg.key === "yday") { const y = new Date(sod); y.setDate(y.getDate() - 1); t0 = y.getTime(); t1 = sod; }
  else { const a = new Date(sod); a.setDate(a.getDate() - (rg.days - 1)); t0 = a.getTime(); }
  if (rg.bucket === "day") {
    try { S = await flowSeries(card, t0, t1, "stats"); } catch (e) { S = null; }
    if (S) approx = true;
    else if (rg.days <= 7) S = await flowSeries(card, t0, t1, "hist");
    else return { error: "nostats" };
  } else S = await flowSeries(card, t0, t1, "hist");
  const groupOf = rg.bucket === "hour" ? (t) => Math.floor(t / HR) * HR : (t) => startOfDay(t);
  const A = card._accum(S, groupOf);
  // fill hours or days without data so the axis is continuous
  const keys = [];
  if (rg.bucket === "hour") for (let t = t0; t < t1; t += HR) keys.push(Math.floor(t / HR) * HR);
  else for (let t = t0; t < t1; ) { keys.push(t); const x = new Date(t); x.setDate(x.getDate() + 1); t = x.getTime(); }
  const m = new Map(A.groups.map((g) => [g.a, g]));
  A.groups = keys.map((k) => m.get(k) || { a: k, fs: 0, fb: 0, fg: 0, sold: 0, cost: 0, inc: 0, save: 0, bat: 0 });
  return { ...A, t0, t1, approx };
}
async function loadRange(hass, ids, rg, fac) {
  const now = Date.now(), t0 = now - rg.ms, tp = t0 - rg.ms, out = {};
  if (rg.src === "stats") {
    let st = null;
    try { st = await fetchStats(hass, ids, tp - HR, now); } catch (e) { st = null; }
    if (st && ids.every((id) => (st[id] || []).length > 2)) {
      ids.forEach((id) => {
        const f = fac[id] ?? 1;
        const hb = st[id].map((r) => ({ a: r[0], b: r[0] + HR, t: r[0] + HR / 2, v: r[1] === null ? null : r[1] * f, min: r[2] === null ? null : r[2] * f, max: r[3] === null ? null : r[3] * f, wh: r[1] === null ? 0 : r[1] * f }));
        const cur = hb.filter((b) => b.t >= t0), prev = hb.filter((b) => b.t < t0 && b.t >= tp).map((b) => ({ ...b, a: b.a + rg.ms, b: b.b + rg.ms, t: b.t + rg.ms }));
        out[id] = { main: aggregate(cur, rg.agg), prev: aggregate(prev, rg.agg), bars: byDay(cur, rg.days, now), band: true };
      });
      return { t0, t1: now, ids: out, src: "stats" };
    }
    if (rg.ms > 8 * DAY) return { error: "nostats" };
  }
  const h = await fetchHistory(hass, ids, tp, now);
  ids.forEach((id) => {
    const f = fac[id] ?? 1;
    const pts = h[id].map(([t, v]) => [t, v === null ? null : v * f]);
    const n = rg.n || Math.round(rg.ms / HR);
    const main = resample(pts, t0, now, n, now);
    const prev = resample(pts, tp, t0, n, now).map((b) => ({ ...b, a: b.a + rg.ms, b: b.b + rg.ms, t: b.t + rg.ms }));
    let bars;
    if (rg.bar === "day") {
      const a = startOfDay(now) - (rg.days - 1) * DAY, nh = Math.ceil((now - a) / HR);
      bars = byDay(resample(pts, a, a + nh * HR, nh, now), rg.days, now);
    } else {
      const a = Math.floor(t0 / rg.bar) * rg.bar, nb = Math.ceil((now - a) / rg.bar);
      bars = resample(pts, a, a + nb * rg.bar, nb, now);
    }
    out[id] = { main, prev, bars, band: false };
  });
  return { t0, t1: now, ids: out, src: "hist" };
}
const sumWh = (bs) => bs.reduce((s, b) => s + (b.wh || 0), 0);
function wMean(bs) { let s = 0, d = 0; bs.forEach((b) => { if (b.v !== null) { const w = b.d || (b.b - b.a); s += b.v * w; d += w; } }); return d ? s / d : null; }
function peakOf(bs, useMax = true) { let p = null; bs.forEach((b) => { const v = useMax && b.max !== null ? b.max : b.v; if (v !== null && (!p || v > p.v)) p = { t: b.t, v }; }); return p; }
function lowOf(bs) { let p = null; bs.forEach((b) => { const v = b.min !== null ? b.min : b.v; if (v !== null && (!p || v < p.v)) p = { t: b.t, v }; }); return p; }

/* ---------- charts ---------- */
function niceTicks(min, max, count = 4) {
  if (min === max) { min -= 1; max += 1; }
  const raw = (max - min) / count, p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p;
  const step = (m < 1.5 ? 1 : m < 2.25 ? 2 : m < 3.5 ? 2.5 : m < 7.5 ? 5 : 10) * p;
  const lo = Math.floor(min / step + 1e-9) * step, hi = Math.ceil(max / step - 1e-9) * step, ticks = [];
  for (let v = lo; v <= hi + step / 1e3; v += step) ticks.push(+v.toFixed(6));
  return { lo, hi, ticks };
}
const f1 = (v) => v.toFixed(1);
const kfmt = (lang) => (v) => (Math.abs(v) >= 1000 ? `${fnum(v / 1000, v % 1000 ? 1 : 0, lang)}k` : fnum(v, 0, lang));
/* Monotone curve: does not overshoot below 0 on flat segments. */
function monoPath(p) {
  const n = p.length;
  if (n < 2) return "";
  if (n === 2) return `M${f1(p[0][0])} ${f1(p[0][1])} L${f1(p[1][0])} ${f1(p[1][1])}`;
  const dx = [], m = [], t = [];
  for (let i = 0; i < n - 1; i++) { dx[i] = p[i + 1][0] - p[i][0] || 1e-6; m[i] = (p[i + 1][1] - p[i][1]) / dx[i]; }
  t[0] = m[0]; t[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (3 * (dx[i - 1] + dx[i])) / ((2 * dx[i] + dx[i - 1]) / m[i - 1] + (dx[i] + 2 * dx[i - 1]) / m[i]);
  let d = `M${f1(p[0][0])} ${f1(p[0][1])}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += ` C${f1(p[i][0] + h)} ${f1(p[i][1] + t[i] * h)},${f1(p[i + 1][0] - h)} ${f1(p[i + 1][1] - t[i + 1] * h)},${f1(p[i + 1][0])} ${f1(p[i + 1][1])}`;
  }
  return d;
}
/* Keeps only active segments (plus a zero point on each side). */
function onlyActive(pts, thr = 1) {
  const act = pts.map((p) => p[1] !== null && Math.abs(p[1]) > thr);
  return pts.map((p, i) => [p[0], act[i] || act[i - 1] || act[i + 1] ? p[1] : null]);
}
function runs(pts) { const r = []; let c = []; pts.forEach((p) => { if (p[1] === null || p[1] === undefined) { if (c.length) r.push(c); c = []; } else c.push(p); }); if (c.length) r.push(c); return r; }

/* ---------- icons (24px viewBox) ---------- */
const BAT = '<rect x="6.5" y="5" width="11" height="16" rx="2.2"/><path d="M10 2.8h4"/>';
const PYL = '<path d="M7.5 21 10.6 4h2.8L16.5 21M6 8h12M7 13.5h10M9 17.5l6-4M15 17.5l-6-4"/>';
const ICONS = {
  solar: '<g class="i-spin"><path d="M12 1.8v2.4M12 19.8v2.4M4.8 4.8l1.7 1.7M17.5 17.5l1.7 1.7M1.8 12h2.4M19.8 12h2.4M4.8 19.2l1.7-1.7M17.5 6.5l1.7-1.7"/></g><circle class="f i-pulse" cx="12" cy="12" r="4.4"/>',
  consumption: '<path d="M3 11.2 12 4l9 7.2"/><path d="M5.6 9.4V20.5h12.8V9.4"/><path class="i-pulse f" d="M12.9 10.6 9.8 15.4h2.6l-1.3 3.6 3.4-5h-2.6z"/>',
  charge: BAT + '<path class="i-up" d="M9.6 15.2 12 12.8l2.4 2.4M9.6 11.6 12 9.2l2.4 2.4"/>',
  discharge: BAT + '<path class="i-down" d="M9.6 9.2 12 11.6l2.4-2.4M9.6 12.8 12 15.2l2.4-2.4"/>',
  grid_buy: PYL + '<path class="i-flow" d="M1 8h4.5M18.5 8H23"/>',
  grid_sell: PYL + '<path class="i-flow rev" d="M1 8h4.5M18.5 8H23"/>',
  generic: '<path class="i-pulse" d="M13 2 5 13.5h6L10 22l9-12h-6z"/>',
  health: '<rect x="2.5" y="7" width="17" height="10" rx="2.2"/><path d="M21.5 10.5v3"/><path class="i-beat" d="M5 12h2.6l1.5-2.6 2.2 5.2 1.6-2.6H17"/>',
};
const icoSvg = (k) => `<svg class="ico" viewBox="0 0 24 24">${ICONS[k] || ICONS.generic}</svg>`;
const ringSvg = () => `<svg class="ring" viewBox="0 0 40 40"><circle class="rt" cx="20" cy="20" r="18"/><circle class="rv" cx="20" cy="20" r="18" stroke-dasharray="0 200"/></svg>`;

/* =====================================================================
 * Card styles
 * ===================================================================== */
const TILE_CSS = `
:host{display:block;height:100%}
ha-card{display:block;position:relative;height:100%;min-height:108px;overflow:hidden;isolation:isolate;border-radius:var(--ha-card-border-radius,12px);background:#14161c;border:1px solid rgba(255,255,255,.07);box-shadow:var(--ha-card-box-shadow,none);color:#fff;cursor:pointer;container-type:size;font-family:var(--ha-font-family-body,var(--primary-font-family,inherit));-webkit-font-smoothing:antialiased;transition:transform .25s cubic-bezier(.2,.8,.2,1),border-color 1s;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none;--k:.1;--pk:0}
ha-card:active{transform:scale(.97)}
ha-card.on{border-color:rgba(var(--rgb),.28)}
.bg{position:absolute;inset:0;background:linear-gradient(155deg,#1e212b 0%,#111318 100%);z-index:-4}
.glow{position:absolute;inset:-25%;background:radial-gradient(55% 60% at 88% 18%,rgba(var(--rgb),.6),transparent 70%),radial-gradient(45% 55% at 5% 105%,rgba(var(--rgb),.3),transparent 70%);opacity:var(--k);transition:opacity 1.4s;z-index:-3}
.on .glow{animation:breathe 7s ease-in-out infinite}
.sheen{position:absolute;inset:0;background:linear-gradient(105deg,transparent 38%,rgba(255,255,255,.09) 50%,transparent 62%);transform:translateX(-130%);z-index:-1;pointer-events:none}
.on .sheen{animation:sheen 8s ease-in-out infinite}
.parts{position:absolute;inset:0;z-index:-2;opacity:var(--pk);transition:opacity 1.2s;pointer-events:none}
.parts i{position:absolute;bottom:-8px;width:3px;height:3px;border-radius:50%;background:rgb(var(--rgb));box-shadow:0 0 6px 1px rgba(var(--rgb),.85);animation:rise var(--spd,5s) linear infinite;opacity:0}
.down .parts i{bottom:auto;top:-8px;animation-name:fall}
.spark{position:absolute;left:0;bottom:0;width:100%;height:40%;overflow:visible;z-index:-2;pointer-events:none}
.sl{fill:none;stroke:rgb(var(--rgb));stroke-width:2;stroke-linecap:round;stroke-linejoin:round;filter:drop-shadow(0 0 4px rgba(var(--rgb),.75))}
.draw .sl{stroke-dasharray:1;stroke-dashoffset:1;animation:draw 1.6s cubic-bezier(.4,0,.2,1) forwards}
.draw .sa{animation:fadein 1.4s .3s both}
.sd{fill:#fff}
.sp{fill:rgb(var(--rgb));transform-box:fill-box;transform-origin:center;animation:ping 2.2s ease-out infinite}
.fg{position:absolute;inset:0;padding:10px 12px;display:flex;flex-direction:column;min-width:0}
.head{display:flex;align-items:center;gap:9px;min-width:0}
.badge{position:relative;width:30px;height:30px;flex:none;display:grid;place-items:center;border-radius:50%;background:rgba(var(--rgb),.16);color:rgb(var(--rgb));transition:background 1s,color 1s}
.ring{position:absolute;left:-3px;top:-3px;width:36px;height:36px;transform:rotate(-90deg);overflow:visible}
.ring circle{fill:none;stroke-width:2.4}
.rt{stroke:rgba(255,255,255,.08)}
.rv{stroke:rgb(var(--rgb));stroke-linecap:round;transition:stroke-dasharray 1.4s cubic-bezier(.3,1.2,.5,1);filter:drop-shadow(0 0 3px rgba(var(--rgb),.9))}
.ico{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;overflow:visible}
.ico .f{fill:currentColor;stroke:none}
.on .i-spin{animation:spin 14s linear infinite;transform-origin:12px 12px}
.on .i-pulse{animation:pulse 2.4s ease-in-out infinite;transform-origin:12px 12px}
.on .i-up{animation:up 1.5s ease-in-out infinite}
.on .i-down{animation:dn 1.5s ease-in-out infinite}
.i-flow{stroke-dasharray:1.5 2.5}
/* Stroke animations repaint the card on every frame, so they play when a new reading arrives
   (the "go" class, see _replay) and then rest instead of looping forever. */
.on.go .i-flow,.hb.on .i-flow{animation:flow .9s linear 6 both}
.i-beat{stroke-dasharray:22;stroke-dashoffset:0}
/* 1.5 cycles: draw, erase and draw again, ending with the trace fully drawn. */
.on.go .i-beat,.hb.on .i-beat{animation:beat 2.2s ease-in-out 1.5 both}
.on .i-flow.rev,.hb.on .i-flow.rev{animation-direction:reverse}
.name{font-size:13px;font-weight:500;opacity:.8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.val{display:flex;align-items:baseline;margin-top:7px;font-size:clamp(22px,23cqh,46px);font-weight:600;letter-spacing:-.025em;line-height:1;font-variant-numeric:tabular-nums;white-space:nowrap;text-shadow:0 0 20px rgba(var(--rgb),calc(var(--k) * .9)),0 1px 2px rgba(0,0,0,.45)}
.u{font-size:.46em;font-weight:500;opacity:.62;margin-left:3px;letter-spacing:0}
.sub{font-size:11px;opacity:.78;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-shadow:0 1px 3px #000,0 0 8px #111}
.sub b{font-weight:600;opacity:1}
.sub .eur{font-weight:600;color:rgb(var(--ec,var(--rgb)))}
.tpill{margin-left:auto;flex:none;display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:600;padding:2px 8px 2px 7px;border-radius:999px;color:rgb(var(--c));background:rgba(var(--c),.15);white-space:nowrap;transition:color .6s,background .6s}
.tpill i{width:6px;height:6px;border-radius:50%;background:currentColor;flex:none}
.tpill .tr{display:none;opacity:.85;font-weight:500}
.tpill:empty{display:none}
@container (min-width:250px){.tpill .tr{display:inline}}
@container (max-width:170px){.tpill{display:none}}
/* battery */
.brow{flex-direction:row;align-items:center;gap:12px}
.cell{height:100%;max-height:150px;aspect-ratio:44/80;flex:none;filter:drop-shadow(0 0 12px rgba(var(--rgb),calc(var(--k) * .6)))}
.cell svg{width:100%;height:100%;display:block;overflow:visible}
.lvl{transition:transform 1.8s cubic-bezier(.3,1.1,.4,1)}
.w1{animation:wave 3.2s linear infinite}
.w2{animation:wave 4.6s linear infinite reverse}
.bub circle{opacity:0}
.chg .bub circle{animation:bub 2.6s ease-in infinite}
.bolt{opacity:0;transition:opacity .6s}
.chg .bolt{opacity:.95;animation:pulse 2s ease-in-out infinite;transform-origin:22px 42px}
.info{flex:1;min-width:0;display:flex;flex-direction:column}
.info .val{margin-top:4px}
.stt{display:flex;align-items:center;gap:6px;font-size:12px;font-weight:500;margin-top:5px;white-space:nowrap;min-width:0;padding-left:1px;text-shadow:0 1px 3px rgba(0,0,0,.6)}
.stx{overflow:hidden;text-overflow:ellipsis;min-width:0}
.stt .dot{width:7px;height:7px;border-radius:50%;flex:none;background:currentColor}
.chg .stt .dot,.dis .stt .dot{animation:dotp 1.8s ease-out infinite}.chg .stt .dot,.dis .stt .dot{position:relative}.chg .stt .dot::after,.dis .stt .dot::after{content:"";position:absolute;inset:0;border-radius:50%;background:currentColor;pointer-events:none;animation:dotr 1.8s ease-out infinite}
.bat .spark{left:auto;right:0;width:62%;opacity:.7;height:40%}
@container (max-height:104px){.sub.est{display:none}}
.sub.est{display:flex;gap:7px;align-items:baseline}
.sub.est .et{min-width:0;overflow:hidden;text-overflow:ellipsis}
.sub.est .eur{flex:none}
@container (max-width:250px){.sub.est .et:not(:only-child){display:none}}
@container (max-width:230px){.bat .spark{display:none}}
@container (min-height:200px){.val{margin-top:auto}.badge{width:38px;height:38px}.ring{width:46px;height:46px;left:-4px;top:-4px}.ico{width:22px;height:22px}.name{font-size:15px}.sub{font-size:13px}}
.paused *,.paused{animation-play-state:paused !important}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none !important}}
@keyframes rise{0%{transform:translateY(0);opacity:0}15%{opacity:1}85%{opacity:.7}100%{transform:translateY(-130cqh);opacity:0}}
@keyframes fall{0%{transform:translateY(0);opacity:0}15%{opacity:1}85%{opacity:.7}100%{transform:translateY(130cqh);opacity:0}}
@keyframes sheen{0%,62%{transform:translateX(-130%)}100%{transform:translateX(130%)}}
@keyframes breathe{50%{transform:scale(1.08) translate(-2%,2%)}}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes pulse{50%{transform:scale(.86);opacity:.75}}
@keyframes up{0%,100%{transform:translateY(1.6px);opacity:.45}50%{transform:translateY(-1.6px);opacity:1}}
@keyframes dn{0%,100%{transform:translateY(-1.6px);opacity:.45}50%{transform:translateY(1.6px);opacity:1}}
@keyframes flow{to{stroke-dashoffset:-8}}
@keyframes beat{0%{stroke-dashoffset:22}45%,70%{stroke-dashoffset:0}100%{stroke-dashoffset:-22}}
@keyframes ping{0%{transform:scale(1);opacity:.75}100%{transform:scale(3.4);opacity:0}}
@keyframes draw{to{stroke-dashoffset:0}}
@keyframes fadein{from{opacity:0}}
@keyframes wave{from{transform:translateX(0)}to{transform:translateX(44px)}}
@keyframes bub{0%{transform:translateY(0);opacity:0}20%{opacity:.8}100%{transform:translateY(-58px);opacity:0}}
/* Pulse: the dot dims slightly while a ring grows and fades. Only opacity and transform are
   animated (on a pseudo-element) so the compositor runs it without repainting the card. */
@keyframes dotp{0%{opacity:1}70%{opacity:.75}100%{opacity:1}}
@keyframes dotr{0%{transform:scale(1);opacity:.85}100%{transform:scale(2.6);opacity:0}}
`;

let EWC_UID = 0;

/* Common base: lifecycle, history and dialog opening. */
class EwcBase extends HTMLElement {
  /* The price this card uses; the Energy Flow card overrides it. */
  _priceOf(c) { return wowPriceCfg(c); }
  /* Home or device settings changed (wow-core): rebuild only if the price this card uses changed. */
  __wowOnSettings() {
    if (this.__wowCfg && JSON.stringify(this._priceOf(this.__wowCfg)) !== this.__pk) this.setConfig(this.__wowCfg);
  }
  constructor() { super(); this._uid = ++EWC_UID; this._pts = {}; this._visible = true; }
  /* _lang: number and date locale · _tl: UI string language · _t(): translate */
  get _lang() { return WI.fmtLang(this._hass, this._config); }
  get _tl() { return WI.lang(this._hass, this._config); }
  _t(k, v) { return T(this._tl, k, v); }
  /* True once per language change, so the card re-renders its text. */
  _langChanged() { if (this._ul === this._tl) return false; this._ul = this._tl; return true; }
  getCardSize() { return 2; }
  getGridOptions() { return { columns: 6, rows: 2, min_columns: 3, min_rows: 2 }; }
  getLayoutOptions() { return { grid_columns: 2, grid_rows: 2, grid_min_rows: 2 }; }

  connectedCallback() {
    // Home Assistant builds cards detached and moves them between columns; observe again after every reconnect.
    if (this._ro && this._roEl) this._ro.observe(this._roEl);
    this._io = new IntersectionObserver((en) => { this._visible = en[0].isIntersecting; this._pause(); });
    this._io.observe(this);
    this._onVis = () => { this._pause(); if (!document.hidden && Date.now() - (this._fetchedAt || 0) > 10 * MIN) this._fetch(); };
    document.addEventListener("visibilitychange", this._onVis);
    this._refT = setInterval(() => { if (!document.hidden) this._fetch(); }, 15 * MIN);
    if (this._hass && !this._fetchedAt) this._fetch();
  }
  disconnectedCallback() {
    this._io?.disconnect(); this._ro?.disconnect();
    document.removeEventListener("visibilitychange", this._onVis);
    clearInterval(this._refT);
    if (this._dlg) this._dlg.close(true);
  }
  /* One size observer per card; disconnectedCallback stops it and connectedCallback resumes it. */
  _watch(el, fn) {
    this._ro?.disconnect();
    this._ro = new ResizeObserver(fn);
    this._roEl = el;
    this._ro.observe(el);
  }
  _pause() { this._card?.classList.toggle("paused", !this._visible || document.hidden || !!this._dlg); }
  /* Restarts the finite "go" animations; called when the card's own readings change. */
  _replay() {
    const el = this._card;
    if (!el || this._config?.animations === false) return;
    el.classList.remove("go");
    void el.offsetWidth; // force a style flush so the animations start again
    el.classList.add("go");
  }

  _ids() { return [this._config.entity]; }
  _factor(id) { const st = this._hass?.states[id]; return id === this._config.entity && this._isSoc ? 1 : unitFactor(st?.attributes?.unit_of_measurement); }

  async _fetch() {
    if (!this._hass || this._fetching || !this.isConnected) return;
    this._fetching = true;
    try {
      const now = Date.now(), start = Math.min(now - (Number(this._config.hours_to_show) || 24) * HR, startOfDay(now));
      const ids = this._ids();
      const h = await fetchHistory(this._hass, ids, start, now);
      ids.forEach((id) => { const f = this._factor(id), inv = this._sign(id); this._pts[id] = h[id].map(([t, v]) => [t, v === null ? null : v * f * inv]); });
      this._fetchedAt = now;
      this._drawn = false;
      this._renderSpark(true);
      this._update();
    } catch (e) { console.warn("energy-wow-card: history not available", e); }
    this._fetching = false;
  }
  _sign() { return 1; }
  _live(id, v) {
    const p = this._pts[id];
    if (!p) return;
    const last = p[p.length - 1];
    if (!last || last[1] !== v) p.push([Date.now(), v]);
    const cut = Math.min(Date.now() - (Number(this._config.hours_to_show) || 24) * HR, startOfDay(Date.now())) - HR;
    while (p.length > 2 && p[1][0] < cut) p.shift();
  }

  _tween(el, to, fmt) {
    const from = this._shown ?? null;
    this._shown = to;
    cancelAnimationFrame(this._twR);
    if (from === null || to === null || this._config.animations === false) { el.textContent = fmt(to); return; }
    const t0 = performance.now(), dur = 900;
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = fmt(from + (to - from) * e);
      if (k < 1) this._twR = requestAnimationFrame(step);
    };
    this._twR = requestAnimationFrame(step);
  }

  _sparkPath(svg, bs, top = 4) {
    const W = svg.clientWidth || svg.getBoundingClientRect().width, Hh = svg.clientHeight || svg.getBoundingClientRect().height;
    if (W < 20 || Hh < 10) return null;
    const vals = bs.map((b) => b.v).filter((v) => v !== null);
    if (vals.length < 2) { svg.innerHTML = ""; return null; }
    const lo = Math.min(0, ...vals), hi = Math.max(...vals, lo + 1e-6);
    const n = bs.length, X = (i) => (i / (n - 1)) * W, Y = (v) => top + (1 - (v - lo) / (hi - lo || 1)) * (Hh - top - 2);
    const pts = bs.map((b, i) => [X(i), b.v === null ? null : Y(b.v)]);
    return { W, Hh, pts, rs: runs(pts) };
  }
  _drawSpark(svg, bs, opts = {}) {
    const g = this._sparkPath(svg, bs, opts.top ?? 6);
    if (!g) return;
    const id = `e${this._uid}`;
    let s = `<defs><linearGradient id="${id}g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" style="stop-color:rgba(var(--rgb),.42)"/><stop offset="1" style="stop-color:rgba(var(--rgb),0)"/></linearGradient></defs>`;
    g.rs.forEach((r) => {
      if (r.length < 2) return;
      const d = monoPath(r);
      s += `<path class="sa" d="${d} L${f1(r[r.length - 1][0])} ${g.Hh} L${f1(r[0][0])} ${g.Hh}Z" fill="url(#${id}g)"/>`;
      s += `<path class="sl" d="${d}" pathLength="1"/>`;
    });
    const last = g.pts.filter((p) => p[1] !== null).pop();
    if (last) s += `<circle class="sp" cx="${f1(last[0] - 2)}" cy="${f1(last[1])}" r="2.4"/><circle class="sd" cx="${f1(last[0] - 2)}" cy="${f1(last[1])}" r="2.4"/>`;
    svg.setAttribute("viewBox", `0 0 ${f1(g.W)} ${f1(g.Hh)}`);
    svg.innerHTML = s;
  }

  _onTap() {
    const ta = this._config.tap_action || "history";
    if (ta === "none") return;
    if (ta === "more-info") {
      this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: this._config.entity } }));
      return;
    }
    if (this._dlg) return;
    const d = document.createElement("energy-wow-dialog");
    this._dlg = d;
    d.addEventListener("ewc-closed", () => { this._dlg = null; this._pause(); });
    document.body.appendChild(d);
    this._pause();
    d.open(this, this._card.getBoundingClientRect());
  }

  _observe() {
    this._watch(this._card, () => { const w = this._card.clientWidth; if (w && w !== this._lw) { this._lw = w; this._renderSpark(false); } });
  }
}

/* =====================================================================
 * Power card
 * ===================================================================== */
class EnergyWowCard extends EwcBase {
  static getStubConfig(hass) {
    const e = Object.keys(hass?.states || {}).find((id) => id.startsWith("sensor.") && /^(k?W)$/i.test(hass.states[id].attributes?.unit_of_measurement || ""));
    return { entity: e || "sensor.power" };
  }
  connectedCallback() {
    super.connectedCallback();
    this._onPrice = () => { this._fetchedAt = 0; this._fetch(); };
    window.addEventListener("wow-price", this._onPrice);
  }
  disconnectedCallback() { super.disconnectedCallback(); window.removeEventListener("wow-price", this._onPrice); }
  setConfig(c) {
    if (!c || !c.entity) throw new Error(T(WI.lang(this._hass, c), "err_power"));
    const prev = this._config?.entity;
    this._config = { hours_to_show: 24, idle_threshold: 10, animations: true, tap_action: "history", ...c };
    this._config.animations = globalThis.__wowSettings.anim(this, c); // card > device > home > default
    this.__wowCfg = c; this.__pk = JSON.stringify(this._priceOf(c));
    if (prev && prev !== c.entity) { this._pts = {}; this._fetchedAt = 0; this._shown = null; }
    this._build();
    if (this._hass) { this._update(); if (!this._fetchedAt) this._fetch(); }
  }
  get _kindKey() { return KINDS[this._config.kind] ? this._config.kind : detectKind(`${this._config.entity} ${this._config.name || ""} ${this._hass?.states[this._config.entity]?.attributes?.friendly_name || ""}`); }
  get _kind() { return KINDS[this._kindKey]; }
  get _rgb() { return this._config.color ? rgbOf(this._config.color) : rgbOf(this._kind.c1); }
  _sign(id) { return id === this._config.entity && this._config.invert ? -1 : 1; }
  get _pc() { return wowPriceCfg(this._config); }
  get _role() { return COST_ROLE[this._kindKey] ?? null; }
  _priceId() { const p = this._pc; return p && this._role && p.tariff === "sensor" && p.buy_price_entity && this._role !== "income" ? p.buy_price_entity : p && this._role === "income" ? p.sell_price_entity : null; }
  _ids() { const pid = this._priceId(); return pid && pid !== this._config.entity ? [this._config.entity, pid] : [this._config.entity]; }
  _factor(id) { const st = this._hass?.states[id]; return id !== this._config.entity && id === this._priceId() ? priceF(st) : unitFactor(st?.attributes?.unit_of_measurement); }
  /* Price sensor value at t (from today's history or the current state). */
  _pget(id, t) {
    const p = this._pts[id];
    if (p && p.length && t < Date.now() - MIN) { let v = null; for (const [pt, pv] of p) { if (pt > t) break; if (pv !== null) v = pv; } if (v !== null) return v; }
    const st = this._hass?.states[id], v = num(st?.state);
    return v === null ? null : v * priceF(st);
  }
  _pxAt(t) { return wowPx(this._pc, t, this._role === "income" ? "sell" : "buy", (id, tt) => this._pget(id, tt)); }
  /* Today's money: power x price at each moment. */
  _todayMoney() {
    const p = this._pts[this._config.entity], pc = this._pc;
    if (!p || !pc || !this._role) return null;
    const now = Date.now(), a = startOfDay(now), n = Math.max(1, Math.ceil((now - a) / (15 * MIN)));
    const bs = resample(p, a, a + n * 15 * MIN, n, now);
    let eur = 0, ok = false;
    bs.forEach((b) => { if (!b.wh) return; const px = this._pxAt(b.t); if (px === null) return; eur += (Math.abs(b.wh) / 1000) * px; ok = true; });
    return ok ? eur : null;
  }
  /* Current tariff period or price level. */
  _tramo() {
    const pc = this._pc, role = this._role;
    if (!pc || !role || !["grid_buy", "consumption", "generic"].includes(this._kindKey) || pc.tariff === "fixed") return null;
    const now = Date.now(), px = this._pxAt(now);
    if (px === null) return null;
    const u = touOf(pc);
    if (u) { const k = touKey(u, now); return { label: touName(u, k, (x) => this._t(x)), col: TD_COL[k], px }; }
    // PVPC: cheap / normal / expensive relative to the rest of the day
    const pts = (this._pts[pc.buy_price_entity] || []).filter(([t, v]) => t >= startOfDay(now) && v !== null).map(([, v]) => v);
    if (pts.length < 3) return { label: fMoney(px, this._lang, curOf(this._hass, pc), 3), col: "148,163,184", px, plain: true };
    const lo = Math.min(...pts), hi = Math.max(...pts), k = hi - lo < 1e-6 ? 0.5 : (px - lo) / (hi - lo);
    return k < 0.34 ? { label: this._t("px_cheap"), col: TD_COL.valley, px } : k < 0.67 ? { label: this._t("px_normal"), col: TD_COL.flat, px } : { label: this._t("px_dear"), col: TD_COL.peak, px };
  }

  set hass(h) {
    globalThis.__wowSettings.hass(h);
    const old = this._hass;
    this._hass = h;
    if (!this._card) this._build();
    const id = this._config.entity;
    const lc = this._langChanged();
    if (!old || old.states[id] !== h.states[id] || (this._config.energy_entity && old.states[this._config.energy_entity] !== h.states[this._config.energy_entity])) { this._update(); this._replay(); }
    else if (lc) this._update();
    if (!this._fetchedAt && this.isConnected) this._fetch();
    if (this._dlg) this._dlg.refresh();
  }

  _build() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    const parts = Array.from({ length: 9 }, (_, i) => `<i style="left:${(6 + Math.random() * 88).toFixed(1)}%;animation-delay:${(-Math.random() * 6).toFixed(2)}s;width:${(2 + Math.random() * 2).toFixed(1)}px;height:${(2 + Math.random() * 2).toFixed(1)}px"></i>`).join("");
    this.shadowRoot.innerHTML = `<style>${TILE_CSS}</style>
<ha-card tabindex="0" role="button">
  <div class="bg"></div><div class="glow"></div><div class="parts">${parts}</div><svg class="spark"></svg><div class="sheen"></div>
  <div class="fg">
    <div class="head"><div class="badge">${ringSvg()}<span class="icw"></span></div><div class="name"></div><span class="tpill"></span></div>
    <div class="val"><span class="n">–</span><span class="u"></span></div>
    <div class="sub"></div>
  </div>
</ha-card>`;
    const $ = (s) => this.shadowRoot.querySelector(s);
    this._card = $("ha-card");
    this._el = { name: $(".name"), n: $(".n"), u: $(".u"), sub: $(".sub"), spark: $(".spark"), rv: $(".rv"), icw: $(".icw"), tp: $(".tpill") };
    this._card.addEventListener("click", () => this._onTap());
    this._card.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); this._onTap(); } });
    this._shown = null;
    this._iconKey = null;
    this._observe();
  }

  _value() {
    const st = this._hass?.states[this._config.entity];
    const v = num(st?.state);
    return v === null ? null : v * unitFactor(st.attributes?.unit_of_measurement) * this._sign(this._config.entity);
  }
  _peak() {
    const p = this._pts[this._config.entity];
    if (!p) return null;
    const now = Date.now(), t0 = now - (Number(this._config.hours_to_show) || 24) * HR;
    let mx = 0;
    p.forEach(([t, v]) => { if (t >= t0 && v !== null && Math.abs(v) > mx) mx = Math.abs(v); });
    return Math.max(mx, Number(this._config.max) || 0) || null;
  }
  _today() {
    const ee = this._config.energy_entity && this._hass.states[this._config.energy_entity];
    if (ee && num(ee.state) !== null) {
      const u = String(ee.attributes?.unit_of_measurement || "kWh").toLowerCase();
      return num(ee.state) * (u === "wh" ? 1 : u === "mwh" ? 1e6 : 1e3);
    }
    const p = this._pts[this._config.entity];
    if (!p) return null;
    const now = Date.now();
    return resample(p, startOfDay(now), now, 1, now)[0].wh;
  }

  _update() {
    if (!this._hass || !this._card) return;
    const c = this._config, st = this._hass.states[c.entity], lang = this._lang;
    this._card.style.setProperty("--rgb", this._rgb);
    this._card.classList.toggle("down", this._kind.dir === "down");
    if (this._iconKey !== this._kindKey) { this._iconKey = this._kindKey; this._el.icw.innerHTML = icoSvg(c.icon_kind || this._kind.icon); }
    this._el.name.textContent = c.name ?? st?.attributes?.friendly_name ?? c.entity;
    if (!st) { this._el.n.textContent = "–"; this._el.sub.textContent = this._t("not_found", { id: c.entity }); return; }
    const v = this._value();
    if (v !== null) this._live(c.entity, v);
    const unit = fP(v, lang).u;
    this._el.u.textContent = unit;
    this._tween(this._el.n, v, (x) => fP(x, lang).v);
    const peak = this._peak(), a = Math.abs(v ?? 0), idle = a < Number(c.idle_threshold);
    const k = idle ? 0.12 : clamp(0.3 + 0.7 * (a / Math.max(peak || a, 1)), 0.3, 1);
    this._card.style.setProperty("--k", k.toFixed(2));
    this._card.style.setProperty("--pk", idle ? "0" : (0.35 + 0.65 * k).toFixed(2));
    this._card.style.setProperty("--spd", `${(6.5 - 4.5 * k).toFixed(1)}s`);
    this._card.classList.toggle("on", !idle);
    const C = 2 * Math.PI * 18, fr = peak ? clamp(a / peak, 0, 1) : 0;
    this._el.rv.setAttribute("stroke-dasharray", `${(C * fr).toFixed(1)} 200`);
    const today = this._today(), eur = showCost(c) ? this._todayMoney() : null, role = this._role, cur = curOf(this._hass, this._pc);
    const money = eur === null ? "" : ` · <span class="eur" title="${this._t(role === "cost" ? "t_cost_today" : role === "income" ? "t_income_today" : "t_value_today")}">${role === "income" ? "+" : role === "value" ? "≈ " : ""}${fMoney(eur, lang, cur)}</span>`;
    this._el.sub.innerHTML = `${idle && !money ? `${this._t("idle")} · ` : ""}${this._t("today_b", { e: today === null ? "–" : fE(today, lang) })}${money}`;
    this._card.style.setProperty("--ec", role === "income" ? "74,222,128" : "var(--rgb)");
    // current period and cost per hour
    const tr = showCost(c) ? this._tramo() : null;
    if (!tr) this._el.tp.innerHTML = "";
    else {
      const rate = !idle && v !== null ? (Math.abs(v) / 1000) * tr.px : null;
      this._el.tp.style.setProperty("--c", tr.col);
      this._el.tp.innerHTML = `${tr.plain ? "" : "<i></i>"}${tr.label}${rate !== null ? `<span class="tr">· ${fMoney(rate, lang, cur)}/h</span>` : !tr.plain ? `<span class="tr">· ${fnum(tr.px, 3, lang)}</span>` : ""}`;
      this._el.tp.title = this._t(tr.plain ? "tp_title_plain" : "tp_title", { p: tr.label, px: fPx(tr.px, lang, cur) }) + (rate !== null ? this._t("tp_rate", { r: fMoney(rate, lang, cur) }) : "");
    }
    if (Date.now() - (this._sparkAt || 0) > 30e3) this._renderSpark(false);
  }

  _renderSpark(anim) {
    const p = this._pts[this._config.entity];
    if (!p || !this._el) return;
    const now = Date.now(), hrs = Number(this._config.hours_to_show) || 24;
    const n = clamp(Math.round((this._card.clientWidth || 180) / 5), 24, 96);
    const bs = resample(p, now - hrs * HR, now, n, now);
    this._sparkAt = now;
    const svg = this._el.spark;
    this._drawSpark(svg, bs);
    if ((anim || !this._drawn) && this._config.animations !== false && svg.innerHTML) {
      this._drawn = true;
      svg.classList.remove("draw"); void svg.getBoundingClientRect(); svg.classList.add("draw");
    }
  }

  _model() {
    const c = this._config, st = this._hass.states[c.entity], v = this._value(), lang = this._lang;
    const idle = Math.abs(v ?? 0) < Number(c.idle_threshold);
    return {
      type: "power", card: this, hass: this._hass, config: c, lang, tl: this._tl, entity: c.entity,
      name: c.name ?? st?.attributes?.friendly_name ?? c.entity, kind: this._kind, kindKey: this._kindKey,
      rgb: this._rgb, c1: c.color || this._kind.c1, c2: this._kind.c2, icon: c.icon_kind || this._kind.icon,
      value: v, unitF: unitFactor(st?.attributes?.unit_of_measurement) * this._sign(c.entity), idle,
      peak: this._peak(), today: this._today(), price: this._role ? this._pc : null, role: this._role, todayEur: this._todayMoney(), pid: this._priceId(),
      ids: this._priceId() ? [c.entity, this._priceId()] : [c.entity], fac: { [c.entity]: unitFactor(st?.attributes?.unit_of_measurement) * this._sign(c.entity), ...(this._priceId() ? { [this._priceId()]: priceF(this._hass.states[this._priceId()]) } : {}) },
    };
  }
}

/* =====================================================================
 * Battery card
 * ===================================================================== */
class BatteryWowCard extends EwcBase {
  constructor() { super(); this._isSoc = true; }
  static getStubConfig(hass) {
    const e = Object.keys(hass?.states || {}).find((id) => hass.states[id].attributes?.device_class === "battery");
    return { entity: e || "sensor.battery_soc" };
  }
  connectedCallback() {
    super.connectedCallback();
    this._onDay = () => this._update();
    window.addEventListener("wow-day", this._onDay);
  }
  disconnectedCallback() { super.disconnectedCallback(); window.removeEventListener("wow-day", this._onDay); }
  setConfig(c) {
    if (!c || !c.entity) throw new Error(T(WI.lang(this._hass, c), "err_soc"));
    this._config = { hours_to_show: 24, idle_threshold: 20, reserve: 0, animations: true, tap_action: "history", ...c };
    this._config.animations = globalThis.__wowSettings.anim(this, c); // card > device > home > default
    this.__wowCfg = c; this.__pk = JSON.stringify(this._priceOf(c));
    this._pts = {}; this._fetchedAt = 0; this._shown = null;
    this._build();
    if (this._hass) { this._update(); this._fetch(); }
  }
  _ids() { return [this._config.entity]; }
  _powerIds() { const c = this._config; return [c.power_entity, c.charge_entity, c.discharge_entity].filter(Boolean); }

  set hass(h) {
    globalThis.__wowSettings.hass(h);
    const old = this._hass;
    this._hass = h;
    if (!this._card) this._build();
    const ids = [this._config.entity, ...this._powerIds()], lc = this._langChanged();
    if (!old || ids.some((id) => old.states[id] !== h.states[id])) { this._update(); this._replay(); }
    else if (lc) this._update();
    if (!this._fetchedAt && this.isConnected) this._fetch();
    if (this._dlg) this._dlg.refresh();
  }

  _build() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    const u = this._uid;
    const wave = "M-44 4 Q-33 -1 -22 4 T0 4 T22 4 T44 4 T66 4 T88 4 V96 H-44Z";
    const bubbles = Array.from({ length: 6 }, (_, i) => `<circle cx="${(10 + Math.random() * 24).toFixed(1)}" cy="${(72 + Math.random() * 4).toFixed(1)}" r="${(0.8 + Math.random() * 1.4).toFixed(1)}" fill="#fff" style="animation-delay:${(i * 0.45).toFixed(2)}s"/>`).join("");
    this.shadowRoot.innerHTML = `<style>${TILE_CSS}</style>
<ha-card class="bat" tabindex="0" role="button">
  <div class="bg"></div><div class="glow"></div><svg class="spark"></svg><div class="sheen"></div>
  <div class="fg brow">
    <div class="cell"><svg viewBox="0 0 44 80">
      <defs><clipPath id="bc${u}"><rect x="4" y="8" width="36" height="69" rx="8"/></clipPath>
      <linearGradient id="bl${u}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" style="stop-color:rgb(var(--rgb))"/><stop offset="1" style="stop-color:rgba(var(--rgb),.55)"/></linearGradient></defs>
      <rect class="bcap" x="15" y="2" width="14" height="5" rx="2" fill="rgba(255,255,255,.28)"/>
      <rect x="4" y="8" width="36" height="69" rx="8" fill="rgba(255,255,255,.05)"/>
      <g clip-path="url(#bc${u})">
        <g class="lvl" style="transform:translateY(77px)">
          <path class="w2" d="${wave}" fill="rgba(var(--rgb),.45)" transform="translate(0 -2)" style="fill:rgba(var(--rgb),.45)"/>
          <path class="w1" d="${wave}" fill="url(#bl${u})"/>
        </g>
        <g class="bub">${bubbles}</g>
      </g>
      <rect class="bout" x="4" y="8" width="36" height="69" rx="8" fill="none" stroke="rgba(255,255,255,.3)" stroke-width="1.6"/>
      <rect class="gl" x="8.5" y="13" width="4" height="58" rx="2" fill="rgba(255,255,255,.14)"/>
      <path class="bolt" d="M24.5 31 16 45h6.5l-3 11L28 41h-6.5z" fill="#fff"/>
    </svg></div>
    <div class="info">
      <div class="name"></div>
      <div class="val"><span class="n">–</span><span class="u">%</span></div>
      <div class="stt"><span class="dot"></span><span class="stx"></span></div>
      <div class="sub est"></div>
    </div>
  </div>
</ha-card>`;
    const $ = (s) => this.shadowRoot.querySelector(s);
    this._card = $("ha-card");
    this._el = { name: $(".name"), n: $(".n"), stt: $(".stt"), stx: $(".stx"), est: $(".est"), lvl: $(".lvl"), spark: $(".spark") };
    this._card.addEventListener("click", () => this._onTap());
    this._card.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); this._onTap(); } });
    this._shown = null;
    this._observe();
  }

  _soc() { return num(this._hass?.states[this._config.entity]?.state); }
  _net() {
    const c = this._config, s = this._hass.states;
    const pw = (id) => { const st = s[id]; const v = num(st?.state); return v === null ? null : v * unitFactor(st.attributes?.unit_of_measurement); };
    if (c.power_entity) { const v = pw(c.power_entity); return v === null ? null : v * (c.power_invert ? -1 : 1); }
    if (!c.charge_entity && !c.discharge_entity) return null;
    const ch = c.charge_entity ? pw(c.charge_entity) : 0, di = c.discharge_entity ? pw(c.discharge_entity) : 0;
    if (ch === null && di === null) return null;
    return (ch || 0) - (di || 0);
  }
  /* Percent per hour from the last 45 minutes of SoC history. */
  _slope() {
    const p = this._pts[this._config.entity];
    if (!p) return null;
    const now = Date.now(), t0 = now - 45 * MIN;
    const bs = resample(p, t0, now, 9, now).filter((b) => b.v !== null);
    if (bs.length < 4) return null;
    const n = bs.length, mx = bs.reduce((s, b) => s + b.t, 0) / n, my = bs.reduce((s, b) => s + b.v, 0) / n;
    let sxy = 0, sxx = 0;
    bs.forEach((b) => { sxy += (b.t - mx) * (b.v - my); sxx += (b.t - mx) ** 2; });
    return sxx ? (sxy / sxx) * HR : null;
  }
  _state() {
    const c = this._config, soc = this._soc(), net = this._net();
    const thr = Number(c.idle_threshold);
    let mode = "idle";
    if (net !== null) mode = net > thr ? "chg" : net < -thr ? "dis" : "idle";
    else { const s = this._slope(); if (s !== null) mode = s > 0.8 ? "chg" : s < -0.8 ? "dis" : "idle"; }
    let ms = null;
    const reserve = Number(c.reserve) || 0;
    if (soc !== null && mode !== "idle") {
      const cap = wowCap(this._hass, c).kwh || 0;
      if (cap > 0 && net !== null && Math.abs(net) > thr) {
        const whLeft = mode === "chg" ? ((100 - soc) / 100) * cap * 1000 : ((soc - reserve) / 100) * cap * 1000;
        ms = (whLeft / Math.abs(net)) * HR;
      } else {
        const s = this._slope();
        if (s !== null && Math.abs(s) > 0.5 && Math.sign(s) === (mode === "chg" ? 1 : -1)) ms = ((mode === "chg" ? 100 - soc : soc - reserve) / Math.abs(s)) * HR;
      }
      if (ms !== null && (ms <= 0 || ms > 48 * HR)) ms = null;
    }
    if (soc !== null && soc >= 99.5 && mode !== "dis") { mode = mode === "chg" ? "chg" : "idle"; ms = null; }
    return { soc, net, mode, ms };
  }

  _update() {
    if (!this._hass || !this._card) return;
    const c = this._config, st = this._hass.states[c.entity], lang = this._lang;
    this._el.name.textContent = c.name ?? st?.attributes?.friendly_name ?? this._t("battery");
    if (!st) { this._el.n.textContent = "–"; this._el.stx.textContent = this._t("not_found", { id: c.entity }); return; }
    const S = this._state();
    if (S.soc !== null) this._live(c.entity, S.soc);
    const rgb = socRgb(S.soc);
    this._card.style.setProperty("--rgb", rgb);
    this._tween(this._el.n, S.soc, (x) => fnum(x, (x ?? 0) % 1 && c.decimals ? 1 : 0, lang));
    const y = 8 + 69 * (1 - clamp(S.soc ?? 0, 0, 100) / 100);
    requestAnimationFrame(() => { this._el.lvl.style.transform = `translateY(${(y - 4).toFixed(1)}px)`; });
    this._card.classList.toggle("chg", S.mode === "chg");
    this._card.classList.toggle("dis", S.mode === "dis");
    this._card.classList.toggle("on", S.mode !== "idle");
    const k = S.mode === "idle" ? 0.22 : 0.55 + 0.45 * clamp(Math.abs(S.net ?? 1500) / 3000, 0, 1);
    this._card.style.setProperty("--k", k.toFixed(2));
    const col = S.mode === "chg" ? "#4ADE80" : S.mode === "dis" ? "#38BDF8" : "rgba(255,255,255,.6)";
    this._el.stt.style.color = col;
    const pw = S.net !== null && S.mode !== "idle" ? ` ${fPs(Math.abs(S.net), lang)}` : "";
    this._el.stx.textContent = S.mode === "chg" ? `${this._t("charging")}${pw}` : S.mode === "dis" ? `${this._t("discharging")}${pw}` : this._t(S.soc >= 99.5 ? "full" : "idle");
    const dd = showCost(this._config) ? wowDay() : null, cur = curOf(this._hass, wowPriceCfg({}));
    const sv = dd && Math.abs(dd.bat) >= 0.005 ? `<span class="eur" style="color:inherit;font-weight:500" title="${this._t("t_bat_saved")}">${this._t(S.ms ? "bat_save_short" : "bat_save_today")}<b style="color:${dd.bat >= 0 ? "#4ADE80" : "#FB7185"}">${dd.bat >= 0 ? "+" : ""}${fMoney(dd.bat, lang, cur)}</b></span>` : "";
    this._el.est.innerHTML = (S.ms ? `<span class="et">${this._t(S.mode === "chg" ? "full" : "empty")} ≈ <b>${fTime(Date.now() + S.ms, lang)}</b>${sv ? " ·" : ""}</span>` : "") + sv;
    if (Date.now() - (this._sparkAt || 0) > 30e3) this._renderSpark(false);
  }

  _renderSpark(anim) {
    const p = this._pts[this._config.entity];
    if (!p || !this._el) return;
    const now = Date.now(), hrs = Number(this._config.hours_to_show) || 24;
    const bs = resample(p, now - hrs * HR, now, 48, now);
    this._sparkAt = now;
    this._drawSpark(this._el.spark, bs, { top: 4 });
    const svg = this._el.spark;
    if ((anim || !this._drawn) && this._config.animations !== false && svg.innerHTML) { this._drawn = true; svg.classList.remove("draw"); void svg.getBoundingClientRect(); svg.classList.add("draw"); }
  }

  _model() {
    const c = this._config, st = this._hass.states[c.entity], S = this._state(), rgb = socRgb(S.soc);
    const fac = { [c.entity]: 1 };
    this._powerIds().forEach((id) => { fac[id] = unitFactor(this._hass.states[id]?.attributes?.unit_of_measurement) * (id === c.power_entity && c.power_invert ? -1 : 1); });
    return {
      type: "battery", card: this, hass: this._hass, config: c, lang: this._lang, tl: this._tl, entity: c.entity,
      name: c.name ?? st?.attributes?.friendly_name ?? this._t("battery"), rgb, c1: `rgb(${rgb})`, c2: "#0EA5E9",
      icon: S.mode === "chg" ? "charge" : "discharge", S, ids: [c.entity, ...this._powerIds()], fac,
    };
  }
}

/* =====================================================================
 * Full-screen history
 * ===================================================================== */
const DLG_CSS = `
:host{position:fixed;inset:0;z-index:10000;display:block}
.ov{position:absolute;inset:0;background:#0a0c11;color:#fff;font-family:var(--ha-font-family-body,var(--primary-font-family,Roboto,-apple-system,"Segoe UI",sans-serif));-webkit-font-smoothing:antialiased;overflow:hidden}
.ov.closing{pointer-events:none}
.aur{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.aur i{position:absolute;border-radius:50%;filter:blur(80px);opacity:.34;animation:float 18s ease-in-out infinite alternate}
.aur i:nth-child(1){width:70vmax;height:70vmax;left:-25vmax;top:-35vmax;background:var(--c1)}
.aur i:nth-child(2){width:55vmax;height:55vmax;right:-28vmax;top:15vh;background:var(--c2);animation-duration:23s;opacity:.26}
.aur i:nth-child(3){width:45vmax;height:45vmax;left:15vw;bottom:-32vmax;background:var(--c1);opacity:.16;animation-duration:27s}
.grid{position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.025) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.025) 1px,transparent 1px);background-size:32px 32px;mask-image:linear-gradient(180deg,#000,transparent 70%);-webkit-mask-image:linear-gradient(180deg,#000,transparent 70%)}
.scroll{position:absolute;inset:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y}
.ov::after{content:"";position:absolute;left:0;right:0;top:0;height:env(safe-area-inset-top,0px);background:rgba(10,12,17,.92);z-index:5;pointer-events:none}
.chart{overflow:visible;max-width:100%}
.in{max-width:820px;margin:0 auto;overflow-x:clip;padding:calc(env(safe-area-inset-top,0px) + 14px) 16px calc(env(safe-area-inset-bottom,0px) + 30px);box-sizing:border-box;animation:fadein .5s .12s both}
.top{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
.nm{font-size:20px;font-weight:500}
.dt{font-size:13px;opacity:.65;margin-top:2px}
.x{all:unset;cursor:pointer;width:38px;height:38px;border-radius:50%;background:rgba(255,255,255,.1);display:grid;place-items:center;flex:none;transition:transform .2s,background .2s}
.x:hover{background:rgba(255,255,255,.18)}.x:active{transform:scale(.9)}
.x svg{width:20px;height:20px}
.hero{display:flex;align-items:center;gap:20px;margin:14px 0 16px}
.hb{position:relative;width:78px;height:78px;flex:none;display:grid;place-items:center;border-radius:50%;background:rgba(var(--rgb),.16);color:rgb(var(--rgb));box-shadow:0 0 50px rgba(var(--rgb),.35)}
.hb .ico{width:38px;height:38px;stroke-width:1.6}
.hb .ring{left:-7px;top:-7px;width:92px;height:92px}
.hb .ring circle{stroke-width:1.8}
.hcell{width:62px;height:100px;flex:none;filter:drop-shadow(0 0 22px rgba(var(--rgb),.55))}
.hcell svg{width:100%;height:100%;overflow:visible}
.hv{font-size:clamp(46px,12vw,72px);font-weight:250;letter-spacing:-.035em;line-height:.95;font-variant-numeric:tabular-nums;text-shadow:0 0 40px rgba(var(--rgb),.45)}
.hv .u{font-size:.36em;font-weight:400;opacity:.65;margin-left:4px;letter-spacing:0}
.hs{font-size:14px;margin-top:8px;opacity:.88;display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.pill{display:inline-flex;align-items:center;gap:5px;padding:3px 10px;border-radius:999px;background:rgba(var(--rgb),.16);color:rgb(var(--rgb));font-weight:600;font-size:12.5px}
.pill.dim{background:rgba(255,255,255,.08);color:rgba(255,255,255,.75)}
.pill i{width:6px;height:6px;border-radius:50%;background:currentColor;animation:dotp 1.8s ease-out infinite}.pill i{position:relative}.pill i::after{content:"";position:absolute;inset:0;border-radius:50%;background:currentColor;pointer-events:none;animation:dotr 1.8s ease-out infinite}
.rgs{position:sticky;top:env(safe-area-inset-top,0px);z-index:3;display:flex;gap:6px;padding:10px 16px;margin:0 -16px;-webkit-backdrop-filter:blur(18px) saturate(1.3);backdrop-filter:blur(18px) saturate(1.3);background:rgba(10,12,17,.82)}
.rg{all:unset;cursor:pointer;flex:1;text-align:center;padding:8px 0;border-radius:999px;background:rgba(255,255,255,.07);font-size:13.5px;font-weight:500;transition:background .3s,color .3s,transform .2s;-webkit-tap-highlight-color:transparent}
.rg:active{transform:scale(.95)}
.rg.on{background:rgb(var(--rgb));color:#0b0d12;box-shadow:0 0 20px rgba(var(--rgb),.45)}
.panel{margin-top:14px;min-height:60vh}
.card{background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.085);border-radius:20px;padding:14px 16px;margin-bottom:12px;-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px)}
.card h3{margin:0 0 10px;font-size:11.5px;font-weight:600;letter-spacing:.07em;text-transform:uppercase;opacity:.6;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.leg{margin-left:auto;display:flex;gap:10px;text-transform:none;letter-spacing:0;font-weight:500;opacity:1;font-size:11.5px}
.leg span{display:flex;align-items:center;gap:4px;opacity:.85}
.leg b{display:inline-block;width:12px;height:3px;border-radius:2px}
.leg b.dash{background:repeating-linear-gradient(90deg,#fff 0 3px,transparent 3px 5px) !important;opacity:.6}
.enter .card{animation:upin .6s cubic-bezier(.2,.8,.2,1) both}
.enter .card:nth-child(2){animation-delay:.07s}.enter .card:nth-child(3){animation-delay:.14s}.enter .card:nth-child(4){animation-delay:.21s}.enter .card:nth-child(5){animation-delay:.28s}
.ins{font-size:15.5px;line-height:1.55;opacity:.95}
.ins b{font-weight:600;color:rgb(var(--rgb))}
.ins .up{color:#FB7185}.ins .dn{color:#4ADE80}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px}
.st{background:rgba(255,255,255,.06);border-radius:14px;padding:10px 12px;min-width:0;position:relative;overflow:hidden}
.st::after{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;background:rgb(var(--rgb));opacity:.7}
.st .l{font-size:12px;opacity:.65}
.st .v{font-size:20px;font-weight:500;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
.st .s{font-size:12px;opacity:.65;margin-top:1px}
.chart{position:relative;touch-action:pan-y;user-select:none;-webkit-user-select:none;cursor:crosshair}
.chart svg{display:block;width:100%;overflow:visible}
.chart text{fill:#fff;font-family:inherit}
.ax{font-size:10.5px;opacity:.5}
.xl{font-size:11px;opacity:.65}
.cur{stroke:rgba(255,255,255,.55);stroke-width:1;stroke-dasharray:3 3}
.cd{stroke:#0a0c11;stroke-width:2}
.crv{stroke-dasharray:1;stroke-dashoffset:0}
.enter .crv{animation:drawc 1.5s cubic-bezier(.4,0,.2,1) both}
.enter .area,.enter .band{animation:fadein 1.2s .35s both}
.enter .bar{animation:growb .8s cubic-bezier(.2,.8,.2,1) both;transform-box:fill-box;transform-origin:bottom}
.enter .bar.neg{transform-origin:top}
.bar{transition:opacity .2s}
.chart.hov .bar{opacity:.45}.chart.hov .bar.hl{opacity:1}
.pk circle{transform-box:fill-box;transform-origin:center}
.pk .pr{animation:ping 2.4s ease-out infinite}
.tip{position:absolute;top:0;left:0;transform:translateX(-50%);width:max-content;max-width:min(92%,360px);white-space:normal !important;z-index:2;background:rgba(16,19,27,.88);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);border-radius:10px;padding:5px 10px;font-size:12.5px;white-space:nowrap;pointer-events:none;border:1px solid rgba(255,255,255,.14);line-height:1.35}
.tip b{font-weight:600}
.tip .ti{display:inline-block;white-space:nowrap;margin-right:2px}
.tip i{display:inline-block;width:8px;height:8px;border-radius:50%;margin:0 4px 0 9px;vertical-align:0}
.skel{height:200px;border-radius:14px;background:linear-gradient(90deg,rgba(255,255,255,.04),rgba(255,255,255,.1),rgba(255,255,255,.04));background-size:200% 100%;animation:sk 1.2s linear infinite}
.skel.s{height:60px}
.empty{font-size:13.5px;opacity:.75;padding:6px 0;line-height:1.5}
.foot{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:6px;font-size:12px;opacity:.75;flex-wrap:wrap}
.btn{all:unset;cursor:pointer;padding:8px 14px;border-radius:999px;background:rgba(255,255,255,.1);font-size:13px;font-weight:500}
.btn:hover{background:rgba(255,255,255,.16)}
@keyframes float{to{transform:translate(8vmax,6vmax) scale(1.12)}}
@keyframes upin{from{opacity:0;transform:translateY(18px)}}
@keyframes drawc{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
@keyframes growb{from{transform:scaleY(0)}}
@keyframes sk{from{background-position:200% 0}to{background-position:-200% 0}}
`;

const FLOWDLG_CSS = `
.st .v .pos{color:#4ADE80}.st .v .neg{color:#FB7185}
.fhint{border-left:3px solid rgb(var(--rgb));padding-left:10px}
.tdbar{display:flex;gap:3px;height:8px;margin-top:12px;border-radius:99px;overflow:hidden}
.tdbar i{display:block;min-width:2px;opacity:.85}
:host([wow-light]) .st .v .pos{color:#15803d}:host([wow-light]) .st .v .neg{color:#be123c}
`;

/* "Updated" timestamp: most recent update among the card's sensors, or the one set by updated_entity. */
function wowFreshness(m, lang, tl) {
  const c = m.config || {}, st = m.hass?.states || {};
  const ids = c.updated_entity ? [c.updated_entity] : [...new Set([m.entity, ...(m.ids || []), ...(m.card?._all ? m.card._all() : [])].filter(Boolean))];
  let t = 0;
  ids.forEach((id) => { const s = st[id]; if (!s) return; [s.last_reported, s.last_updated].forEach((x) => { const v = x ? Date.parse(x) : 0; if (v > t) t = v; }); });
  if (!t) return "";
  const ago = Date.now() - t;
  if (ago < 90e3) return T(tl, "upd_now");
  if (ago < 60 * MIN) return T(tl, "upd_min", { n: Math.round(ago / MIN) });
  return new Date(t).toDateString() === new Date().toDateString() ? T(tl, "upd_at", { t: fTime(t, lang) }) : T(tl, "upd_on", { wd: fWd(t, lang).toLowerCase(), t: fTime(t, lang) });
}

let EWC_GID = 0;

class EnergyWowDialog extends HTMLElement {
  constructor() { super(); this.attachShadow({ mode: "open" }); this._r = "24h"; this._tok = 0; }
  get R() { return this.m?.type === "flow" ? FLOW_RANGES : RANGES; }

  open(card, rect) {
    this._card = card;
    this.m = card._model();
    const m = this.m, r = this.shadowRoot;
    this._r = this.R[m.config.default_range] ? m.config.default_range : m.type === "flow" ? "today" : "24h";
    r.innerHTML = `<style>${TILE_CSS}${HEALTH_CSS}${DLG_CSS}${FLOWDLG_CSS}</style>
<div class="ov" role="dialog" aria-modal="true">
  <div class="aur"><i></i><i></i><i></i></div><div class="grid"></div>
  <div class="scroll"><div class="in">
    <div class="top"><div><div class="nm"></div><div class="dt"></div></div>
      <button class="x" aria-label="${this._t("close")}"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="hero"></div>
    <nav class="rgs">${Object.keys(this.R).map((k) => `<button class="rg" data-r="${k}">${this._t(`rg_${k}`)}</button>`).join("")}</nav>
    <div class="panel"></div>
    <div class="foot"><span class="upd"></span>${m.type === "flow" ? "" : `<button class="btn mi">${this._t("more_info")}</button>`}</div>
  </div></div>
</div>`;
    // Set through the DOM, never interpolated: the name comes from Home Assistant.
    r.querySelector(".ov").setAttribute("aria-label", m.name || "");
    const $ = (s) => r.querySelector(s);
    this._el = { ov: $(".ov"), scroll: $(".scroll"), panel: $(".panel"), hero: $(".hero"), nm: $(".nm"), dt: $(".dt"), rgs: [...r.querySelectorAll(".rg")], nav: $(".rgs"), upd: $(".upd") };
    $(".x").addEventListener("click", () => this.close());
    globalThis.__wowSwipe?.($(".ov"), $(".scroll"), () => this.close());
    $(".mi")?.addEventListener("click", () => {
      card.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: m.entity } }));
      this.close();
    });
    this._el.rgs.forEach((b) => b.addEventListener("click", () => this.setRange(b.dataset.r)));
    let sx = null, sy = 0;
    this._el.panel.addEventListener("pointerdown", (e) => { if (e.target.closest(".chart")) { sx = null; return; } sx = e.clientX; sy = e.clientY; });
    this._el.panel.addEventListener("pointerup", (e) => {
      if (sx === null) return;
      const dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
      if (Math.abs(dx) > 70 && Math.abs(dy) < 45) {
        const keys = Object.keys(this.R), i = keys.indexOf(this._r), j = clamp(i + (dx < 0 ? 1 : -1), 0, keys.length - 1);
        if (j !== i) this.setRange(keys[j]);
      }
    });
    this._onKey = (e) => { if (e.key === "Escape") this.close(); };
    document.addEventListener("keydown", this._onKey);
    this._ro = new ResizeObserver(() => { const w = this._el.panel.clientWidth; if (w && w !== this._lw) { this._lw = w; this._mount(false); } });
    this._ro.observe(this._el.panel);
    this._prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    this._theme();
    this._renderHead();
    this.setRange(this._r, true);
    if (rect && m.config.animations !== false && this._el.ov.animate) {
      const W = window.innerWidth, H = window.innerHeight;
      this._from = `inset(${Math.max(0, rect.top)}px ${Math.max(0, W - rect.right)}px ${Math.max(0, H - rect.bottom)}px ${Math.max(0, rect.left)}px round 14px)`;
      this._el.ov.animate([{ clipPath: this._from }, { clipPath: "inset(0px 0px 0px 0px round 0px)" }], { duration: 540, easing: "cubic-bezier(.2,.85,.25,1)" });
    }
  }

  close(instant) {
    if (this._closing) return;
    this._closing = true;
    const done = () => {
      this._ro?.disconnect();
      document.removeEventListener("keydown", this._onKey);
      document.documentElement.style.overflow = this._prevOverflow || "";
      this.remove();
      this.dispatchEvent(new CustomEvent("ewc-closed"));
    };
    if (instant || !this._from || !this._el.ov.animate) return done();
    this._el.ov.classList.add("closing");
    const rect = this._card?._card?.getBoundingClientRect();
    let to = this._from;
    if (rect && rect.width) { const W = window.innerWidth, H = window.innerHeight; to = `inset(${Math.max(0, rect.top)}px ${Math.max(0, W - rect.right)}px ${Math.max(0, H - rect.bottom)}px ${Math.max(0, rect.left)}px round 14px)`; }
    const a = this._el.ov.animate([{ clipPath: "inset(0px 0px 0px 0px round 0px)", opacity: 1 }, { clipPath: to, opacity: 0.4 }], { duration: 380, easing: "cubic-bezier(.4,0,.6,1)", fill: "forwards" });
    a.onfinish = done;
  }

  refresh() {
    if (!this._card || this._closing) return;
    this.m = this._card._model();
    this._theme();
    this._renderHead();
  }

  _theme() {
    const m = this.m, ov = this._el.ov;
    ov.style.setProperty("--rgb", m.rgb);
    ov.style.setProperty("--c1", m.c1);
    ov.style.setProperty("--c2", m.c2);
  }

  get lang() { return this.m.lang; }
  get tl() { return this.m.tl || WI.lang(this.m.hass, this.m.config); }
  _t(k, v) { return T(this.tl, k, v); }
  /* Range texts: rg_ label, rl_ "the last 24 hours", rs_ "today" (flow), rc_ "Today" (flow, sentence start) */
  _rt(pre, rg) { return this._t(`${pre}_${rg.key || this._r}`); }

  _renderHead() {
    const m = this.m, lang = this.lang;
    this._el.nm.textContent = m.name;
    this._el.dt.textContent = new Date().toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long" });
    this._el.upd.textContent = wowFreshness(m, lang, this.tl);
    let html;
    if (m.type === "flow") html = this._heroFlow();
    else if (m.type === "health") html = this._heroHealth();
    else if (m.type === "power") {
      const p = fP(m.value, lang), C = 2 * Math.PI * 18, fr = m.peak ? clamp(Math.abs(m.value ?? 0) / m.peak, 0, 1) : 0;
      html = `<div class="hb ${m.idle ? "" : "on"}">${ringSvg().replace('stroke-dasharray="0 200"', `stroke-dasharray="${(C * fr).toFixed(1)} 200"`)}${icoSvg(m.icon)}</div>
        <div><div class="hv">${p.v}<span class="u">${p.u}</span></div>
        <div class="hs">${m.idle ? `<span class="pill dim">${this._t("idle")}</span>` : `<span class="pill"><i></i>${this._t("now_c")}</span>`}<span>${m.today !== null && m.today !== undefined ? `${this._t("today_b", { e: fE(m.today, lang) })}${m.todayEur !== null && m.todayEur !== undefined ? ` · <b>${m.role === "income" ? "+" : m.role === "value" ? "≈ " : ""}${fMoney(m.todayEur, lang, curOf(m.hass, m.price))}</b>` : ""}` : ""}${m.peak ? `${m.today !== null && m.today !== undefined ? " · " : ""}${this._t("peak_24h", { p: fPs(m.peak, lang) })}` : ""}</span></div></div>`;
    } else {
      const S = m.S, y = 8 + 69 * (1 - clamp(S.soc ?? 0, 0, 100) / 100), u = `d${this._card._uid}`;
      const wave = "M-44 4 Q-33 -1 -22 4 T0 4 T22 4 T44 4 T66 4 T88 4 V96 H-44Z";
      const lbl = S.mode === "chg" ? `${this._t("charging")}${S.net !== null ? ` ${fPs(Math.abs(S.net), lang)}` : ""}` : S.mode === "dis" ? `${this._t("discharging")}${S.net !== null ? ` ${fPs(Math.abs(S.net), lang)}` : ""}` : this._t(S.soc >= 99.5 ? "full" : "idle");
      const est = S.ms ? this._t(S.mode === "chg" ? "full_in" : "empty_in", { d: fDur(S.ms), t: fTime(Date.now() + S.ms, lang) }) : "";
      html = `<div class="hcell ${S.mode}"><svg viewBox="0 0 44 80"><defs><clipPath id="${u}"><rect x="4" y="8" width="36" height="69" rx="8"/></clipPath></defs>
        <rect class="bcap" x="15" y="2" width="14" height="5" rx="2" fill="rgba(255,255,255,.3)"/><rect x="4" y="8" width="36" height="69" rx="8" fill="rgba(255,255,255,.06)"/>
        <g clip-path="url(#${u})"><g style="transform:translateY(${(y - 4).toFixed(1)}px)"><path class="w2" d="${wave}" style="fill:rgba(var(--rgb),.45)"/><path class="w1" d="${wave}" style="fill:rgb(var(--rgb))"/></g></g>
        <rect class="bout" x="4" y="8" width="36" height="69" rx="8" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="1.4"/><rect class="gl" x="8.5" y="13" width="4" height="58" rx="2" fill="rgba(255,255,255,.16)"/></svg></div>
        <div><div class="hv">${fnum(S.soc, 0, lang)}<span class="u">%</span></div>
        <div class="hs"><span class="pill ${S.mode === "idle" ? "dim" : ""}" style="${S.mode === "chg" ? "color:#4ADE80;background:rgba(74,222,128,.15)" : S.mode === "dis" ? "color:#38BDF8;background:rgba(56,189,248,.15)" : ""}">${S.mode === "idle" ? "" : "<i></i>"}${lbl}</span><span>${est}</span></div></div>`;
    }
    if (html !== this._heroHtml) { this._heroHtml = html; this._el.hero.innerHTML = html; }
  }

  setRange(k, first) {
    if (!this.R[k]) k = Object.keys(this.R)[0];
    this._r = k;
    this._el.rgs.forEach((b) => b.classList.toggle("on", b.dataset.r === k));
    if (!first) { const t = this._el.nav.offsetTop; if (this._el.scroll.scrollTop > t) this._el.scroll.scrollTo({ top: t, behavior: "smooth" }); }
    this._load();
  }

  async _load() {
    const tok = ++this._tok, rg = this.R[this._r], m = this.m, p = this._el.panel;
    p.classList.remove("enter");
    p.innerHTML = `<div class="card"><div class="skel s"></div></div><div class="card"><div class="skel"></div></div><div class="card"><div class="skel"></div></div>`;
    let d;
    try { d = m.type === "flow" ? await loadFlow(m.card, rg) : await loadRange(m.hass, m.ids, rg, m.fac); }
    catch (e) { console.error("energy-wow-card", e); d = { error: "fail" }; }
    if (tok !== this._tok || this._closing) return;
    if (d.error) {
      p.innerHTML = this._box("", `<div class="empty">${this._t(d.error === "nostats" && m.type === "flow" ? "err_nostats_flow" : d.error === "nostats" ? "err_nostats" : "err_hist")}</div>`);
      return;
    }
    let out;
    try { out = m.type === "flow" ? this._flow(d, rg) : m.type === "power" ? this._power(d, rg) : m.type === "health" ? this._health(d, rg) : this._battery(d, rg); }
    catch (e) { console.error("energy-wow-card", e); out = { html: this._box("", `<div class="empty">${this._t("err_show")}</div>`), charts: [] }; }
    p.innerHTML = out.html;
    this._charts = out.charts;
    if (m.config.animations !== false) { void p.offsetWidth; p.classList.add("enter"); }
    this._lw = p.clientWidth;
    this._mount();
  }

  _mount() {
    (this._charts || []).forEach((c) => { const host = this._el.panel.querySelector(c.sel); if (host) (c.bars ? this._bchart : this._tchart).call(this, host, c.spec); });
  }

  _box(title, body, extra = "") { return `<div class="card">${title ? `<h3>${title}${extra}</h3>` : ""}${body}</div>`; }
  _stats(items) { return `<div class="stats">${items.filter(Boolean).map((s) => `<div class="st"${s.c ? ` style="--rgb:${s.c}"` : ""}><div class="l">${s.l}</div><div class="v">${s.v}</div>${s.s ? `<div class="s">${s.s}</div>` : ""}</div>`).join("")}</div>`; }
  _leg(items) { return `<span class="leg">${items.map(([c, t, dash]) => `<span><b class="${dash ? "dash" : ""}" style="background:${c}"></b>${t}</span>`).join("")}</span>`; }
  _when(t) { const lang = this.lang; return this.R[this._r].ms <= DAY ? this._t("at_t", { t: fTime(t, lang) }) : this._t("on_wd_at", { wd: fWd(t, lang).toLowerCase(), d: new Date(t).getDate(), t: fTime(t, lang) }); }
  _tipT(t, b) {
    const lang = this.lang, ms = this.R[this._r].ms;
    if (ms <= DAY) return fTime(t, lang);
    if (b && b.b - b.a >= 3 * HR) return `${fWd(b.a, lang)} ${fDay(b.a, lang)} · ${new Date(b.a).getHours()}–${new Date(b.b).getHours() || 24} h`;
    return `${fWd(t, lang)} ${fDay(t, lang)} ${fTime(t, lang)}`;
  }
  _pct(a, b) {
    if (!b || b < 1) return "";
    const bad = this.m.type === "power" && ["consumption", "grid_buy"].includes(this.m.kindKey);
    const p = Math.round(((a - b) / b) * 100);
    if (Math.abs(p) < 1) return this._t("pct_same");
    return this._t("pct_vs", { p: `<span class="${(p > 0) === bad ? "up" : "dn"}">${p > 0 ? "+" : "−"}${Math.abs(p)} %</span>` });
  }

  /* ===== Energy flow: hero and panel ===== */
  _heroFlow() {
    const d = this._fd, lang = this.lang, card = this.m.card, cur = card._cur, t = (k, v) => this._t(k, v);
    const ico = `<div class="hb on" style="--rgb:${d && d.hasBuy && d.T.save < 0 ? "251,113,133" : "74,222,128"}">${icoSvg("generic")}</div>`;
    if (!d) return `${ico}<div><div class="hv" style="opacity:.35">…</div><div class="hs"><span>${t("calculating")}</span></div></div>`;
    const T = d.T, rg = this.R[this._r], self = T.home > 1 ? ((d.L["solar>home"] + d.L["bat>home"]) / T.home) * 100 : null;
    if (d.hasBuy) {
      // number and symbol apart: the symbol is the big figure's unit, whatever side the locale puts it on
      const sv = `${T.save < -0.004 ? "−" : ""}${fnum(Math.abs(T.save), Math.round(-Math.log10(WI.minUnit(lang, cur))), lang)}`;
      return `${ico}<div><div class="hv">${sv}<span class="u">${WI.curSym(lang, cur)}</span></div>
        <div class="hs"><span>${t(T.save >= 0 ? "hero_saved" : "hero_extra", { r: this._rt("rs", rg) })}</span><span class="pill" style="${T.balance >= 0 ? "" : "color:#FB7185;background:rgba(251,113,133,.15)"}">${t("balance")} ${T.balance > 0.004 ? "+" : ""}${fMoney(T.balance, lang, cur)}</span>${self !== null ? `<span class="pill dim">${t("self_suff")} ${fnum(self, 0, lang)} %</span>` : ""}</div></div>`;
    }
    return `${ico}<div><div class="hv">${self === null ? "–" : fnum(self, 0, lang)}<span class="u">%</span></div><div class="hs"><span>${t("hero_self", { r: this._rt("rs", rg) })}</span></div></div>`;
  }
  _flow(d, rg) {
    this._fd = d; this._heroHtml = null; this._renderHead();
    const lang = this.lang, card = this.m.card, cur = card._cur, T = d.T, L = d.L, c = card._config, M = (v) => fMoney(v, lang, cur), P = (v) => fPx(v, lang, cur), t = (k, v) => this._t(k, v);
    const R = this._rt("rc", rg), sun = t("s_solar"), bat = t("s_bat"), grid = t("s_grid"), sold = t("sold");
    const home = T.home, fs = L["solar>home"], fb = L["bat>home"], fg = L["grid>home"];
    const pc = (v) => (home > 1 ? Math.round((v / home) * 100) : 0);
    const self = home > 1 ? ((fs + fb) / home) * 100 : null, selfC = T.solar > 1 ? ((T.solar - L["solar>grid"]) / T.solar) * 100 : null;
    const day = rg.bucket === "hour";
    if (home < 1 && T.solar < 1 && T.gb < 1) return { html: this._box("", `<div class="empty">${t("no_energy")}</div>`), charts: [] };
    // summary sentence
    const srcs = [["solar", fs, RV_COL.solar], ["bat", fb, RV_COL.bat], ["grid", fg, RV_COL.grid]].filter((x) => x[1] > 0.005 * home).sort((a, b) => b[1] - a[1]);
    const sp = srcs.map(([n, v, col]) => `<span style="color:rgb(${col});font-weight:600">${pc(v)} %</span> ${t(`from_${n}`)}`);
    let ins = t("fl_used", { R, e: fE(home, lang), list: sp.length ? `: ${sp.length > 1 ? `${sp.slice(0, -1).join(", ")}${t("and_")}${sp[sp.length - 1]}` : sp[0]}` : "" });
    if (d.hasBuy) {
      ins += t("fl_paid", { c: M(T.cost), e: fE(T.gb, lang), sold: d.hasSell && T.gs > 1 ? t("fl_sold", { i: M(T.income), e: fE(T.gs, lang) }) : "" });
      ins += t("fl_base", { m: M(T.base) });
      ins += T.bat > 0.005 ? t("fl_bat_save", { m: M(T.bat) }) : T.bat < -0.005 ? t("fl_bat_neg", { m: M(T.bat) }) : ".";
    } else if (self !== null) ins += t("fl_self", { n: fnum(self, 0, lang) });
    let html = this._box("", `<div class="ins">${ins}</div>`);
    if (!d.hasBuy) html += this._box("", `<div class="empty fhint">${t("hint_price1")}</div>`);
    // money
    if (d.hasBuy) {
      const avgB = T.gb > 1 ? T.cost / (T.gb / 1000) : null, avgP = T.pbN ? T.pbSum / T.pbN : null;
      html += this._box(t("money"), this._stats([
        { l: t("bought"), v: M(T.cost), s: `${fE(T.gb, lang)}${avgB !== null ? ` · ${P(avgB)}` : ""}`, c: RV_COL.grid },
        { l: sold, v: d.hasSell ? M(T.income) : "–", s: d.hasSell ? fE(T.gs, lang) : `${fE(T.gs, lang)} · ${t("no_sell_price")}`, c: RV_COL.gridOut },
        { l: t("balance"), v: `<span class="${T.balance >= 0 ? "pos" : "neg"}">${T.balance > 0.004 ? "+" : ""}${M(T.balance)}</span>`, s: t("sold_minus_bought"), c: T.balance >= 0 ? "74,222,128" : "251,113,133" },
        { l: t("bat_saving"), v: M(T.bat), s: t(T.bat < -0.005 ? "still_recovering" : "vs_none"), c: RV_COL.bat },
        { l: t("solar_saving"), v: M(T.save - T.bat), s: t("use_and_sale"), c: RV_COL.solar },
        { l: t("no_install"), v: M(T.base), s: t("would_pay"), c: "148,163,184" },
      ]) + (c.buy_price_entity && avgB !== null && avgP !== null && Math.abs(avgB - avgP) > 0.002 ? `<div class="empty" style="margin-top:8px">${t(avgB < avgP ? "fl_avg_below" : "fl_avg_above", { a: P(avgB), p: P(avgP) })}</div>` : ""));
    }
    // grid purchases per tariff period (2.0TD)
    const PU = card._tou, PK = PU ? touKeys(PU) : [];
    if (d.hasBuy && T.per && T.gb > 1 && dearWh(T.per) < 1) {
      html += this._box(t("by_period_buy"), `<div class="tdbar"><i style="flex:1;background:rgb(${TD_COL.valley})"></i></div><div class="empty" style="margin-top:8px">${t("fl_all_valley", { R, v: `<b style="color:rgb(${TD_COL.valley})">${touName(PU, "valley", t)}</b>`, e: fE(T.gb, lang), m: M(T.cost) })}</div>`);
    } else if (d.hasBuy && T.per && T.gb > 1) {
      const PR = T.per, tot = T.gb, best = PR.valley.wh / tot;
      html += this._box(t("by_period_buy"), this._stats(PK.map((k) => ({
        l: capFirst(touName(PU, k, t)), v: fE(PR[k].wh, lang), s: `${Math.round((PR[k].wh / tot) * 100)} % · ${M(PR[k].cost)}`, c: TD_COL[k],
      }))) + `<div class="tdbar">${PK.map((k) => `<i style="flex:${Math.max(0.001, PR[k].wh)};background:rgb(${TD_COL[k]})"></i>`).join("")}</div>`
        + `<div class="empty" style="margin-top:6px">${best >= 0.6 ? t("fl_good", { n: Math.round(best * 100) }) : PR.peak.wh / tot > 0.3 ? t("fl_peak", { n: Math.round((PR.peak.wh / tot) * 100) }) : t("fl_valley", { n: Math.round(best * 100) })}</div>`);
    }
    // sources of home energy
    const G = d.groups, cats = G.map((o) => ({ t: o.a + (day ? HR / 2 : 12 * HR), a: o.a, b: o.a + (day ? HR : DAY) }));
    const lab = (cc, i) => (day ? (new Date(cc.a).getHours() % 3 === 0 ? WI.hour(cc.a, lang) : "") : rg.days <= 7 ? fWd(cc.a, lang) : `${new Date(cc.a).getDate()}`);
    const tip = (cc) => (day ? `${fTime(cc.a, lang)}–${fTime(cc.b, lang)}` : `${fWd(cc.a, lang)} ${fDay(cc.a, lang)}`);
    const kwh = (v) => (Math.abs(v) >= 1000 ? fnum(Math.abs(v) / 1000, Math.abs(v) % 1000 ? 1 : 0, lang) : fnum(Math.abs(v), 0, lang));
    const big = Math.max(...G.map((o) => o.fs + o.fb + o.fg), 0) >= 1000;
    const charts = [{ sel: ".f1", bars: true, spec: {
      h: 200, stack: true, cats, lab, tip, yunit: big ? "kWh" : "Wh", yfmt: (v) => (big ? fnum(Math.abs(v) / 1000, Math.abs(v) % 1000 ? 1 : 0, lang) : kwh(v)),
      series: [
        { name: sun, v: G.map((o) => o.fs), color: `rgb(${RV_COL.solar})`, fmt: (v) => fE(v, lang) },
        { name: bat, v: G.map((o) => o.fb), color: `rgb(${RV_COL.bat})`, fmt: (v) => fE(v, lang) },
        { name: grid, v: G.map((o) => o.fg), color: `rgb(${RV_COL.grid})`, fmt: (v) => fE(v, lang) },
        { name: sold, v: G.map((o) => -o.sold), color: `rgb(${RV_COL.gridOut})`, fmt: (v) => fE(-v, lang) },
      ] } }];
    html += this._box(t("where_from"), `<div class="chart f1"></div>`, this._leg([[`rgb(${RV_COL.solar})`, sun], [`rgb(${RV_COL.bat})`, bat], [`rgb(${RV_COL.grid})`, grid], [`rgb(${RV_COL.gridOut})`, sold]]));
    // money over time
    if (d.hasBuy) {
      if (day) {
        charts.push({ sel: ".f2", spec: { t0: d.t0, t1: d.t1, h: 210, now: rg.key === "today", base: 0, yfmt: (v) => fnum(v, Math.abs(v) < 10 ? 1 : 0, lang),
          series: [
            { kind: "area", name: t("saving"), pts: d.pts.map((p) => [p.t, p.cumS]), color: "#4ADE80", color2: "#10B981", fmt: (v) => M(v) },
            { kind: "line", name: bat, pts: d.pts.map((p) => [p.t, p.cumBat]), color: `rgb(${RV_COL.bat})`, fmt: (v) => M(v) },
            { kind: "dash", name: t("balance"), pts: d.pts.map((p) => [p.t, p.cumB]), color: "rgba(255,255,255,.7)", fmt: (v) => M(v) },
          ] } });
        html += this._box(t("money_day"), `<div class="chart f2"></div>`, this._leg([["#4ADE80", t("saving")], [`rgb(${RV_COL.bat})`, bat], ["#fff", t("balance"), true]]));
      } else {
        charts.push({ sel: ".f2", bars: true, spec: { h: 190, stack: true, cats, lab, tip, yunit: WI.curSym(lang, cur), yfmt: (v) => fnum(v, Math.abs(v) < 10 ? 1 : 0, lang),
          series: [
            { name: sun, v: G.map((o) => o.save - o.bat), color: `rgb(${RV_COL.solar})`, fmt: M },
            { name: bat, v: G.map((o) => o.bat), color: `rgb(${RV_COL.bat})`, fmt: M },
          ] } });
        const best = G.reduce((a, o) => (o.save > (a?.save ?? -1e9) ? o : a), null);
        html += this._box(t("saving_day"), `<div class="chart f2"></div>${best && best.save > 0 ? `<div class="empty" style="margin-top:6px">${t("best_day", { d: `${fWd(best.a, lang)} ${fDay(best.a, lang)}`, m: M(best.save) })}</div>` : ""}`, this._leg([[`rgb(${RV_COL.solar})`, sun], [`rgb(${RV_COL.bat})`, bat]]));
      }
      if (card._tariff !== "fixed" && d.pts.some((p) => p.pb !== null) && new Set(d.pts.map((p) => p.pb)).size > 1) {
        const pp = d.pts.filter((p) => p.pb !== null), lo = pp.reduce((a, p) => (p.pb < a.pb ? p : a)), hi = pp.reduce((a, p) => (p.pb > a.pb ? p : a));
        charts.push({ sel: ".f3", spec: { t0: d.t0, t1: d.t1, h: 170, now: rg.key === "today", yfmt: (v) => fnum(v, 2, lang),
          mark: { t: hi.t, v: hi.pb, label: `${fnum(hi.pb, 3, lang)}` },
          series: [{ kind: "area", name: "", pts: d.pts.map((p) => [p.t, p.pb]), color: `rgb(${RV_COL.grid})`, color2: "#A78BFA", fmt: P }] } });
        html += this._box(t("price"), `<div class="chart f3"></div><div class="empty" style="margin-top:6px">${t("cheapest", { w1: this._when(lo.a), p1: P(lo.pb), w2: this._when(hi.a), p2: P(hi.pb) })}</div>`);
      }
    }
    // solar and consumption
    charts.push({ sel: ".f4", spec: { t0: d.t0, t1: d.t1, h: 200, now: rg.key === "today", yfmt: kfmt(lang),
      series: [
        { kind: "area", name: sun, pts: d.pts.map((p) => [p.t, p.s]), color: `rgb(${RV_COL.solar})`, color2: "#FB923C", fmt: (v) => fPs(v, lang) },
        { kind: "line", name: t("s_home"), pts: d.pts.map((p) => [p.t, p.home]), color: `rgb(${RV_COL.home})`, fmt: (v) => fPs(v, lang) },
      ] } });
    html += this._box(t("solar_use"), `<div class="chart f4"></div>`, this._leg([[`rgb(${RV_COL.solar})`, t("production")], [`rgb(${RV_COL.home})`, t("s_home")]]));
    const cap = wowCap(card._hass, c).kwh;
    html += this._box(t("summary"), this._stats([
      d.hasBuy ? { l: t("total_saving"), v: M(T.save), s: t("sum_save_s", { r: this._rt("rs", rg), m: M(T.base) }), c: "74,222,128" } : null,
      d.hasBuy ? { l: t("bat_saving"), v: M(T.bat), s: t("vs_none"), c: RV_COL.bat } : null,
      d.hasBuy ? { l: t("balance"), v: `<span class="${T.balance >= 0 ? "pos" : "neg"}">${T.balance > 0.004 ? "+" : ""}${M(T.balance)}</span>`, s: t("bought_sold", { c: M(T.cost), i: M(T.income) }), c: T.balance >= 0 ? "74,222,128" : "251,113,133" } : null,
      { l: t("bat_home"), v: fE(fb, lang), s: t("pct_home", { n: pc(fb) }), c: RV_COL.bat },
      { l: t("self_suff"), v: self === null ? "–" : `${fnum(self, 0, lang)} %`, s: t("self_s"), c: "74,222,128" },
      { l: t("self_use"), v: selfC === null ? "–" : `${fnum(selfC, 0, lang)} %`, s: t("self_use_s"), c: RV_COL.solar },
      { l: t("solar_prod"), v: fE(T.solar, lang), c: RV_COL.solar },
      { l: t("home_use"), v: fE(home, lang), c: RV_COL.home },
      { l: bat, v: `${fE(T.bc, lang)}`, s: t("bat_s", { e: fE(T.bd, lang) }), c: RV_COL.bat },
      cap > 0 ? { l: t("eq_cycles"), v: fnum(T.bd / 1000 / cap, 2, lang), s: t("capacity_n", { n: fnum(cap, 1, lang) }) } : null,
    ]));
    if (!d.hasBuy) html += this._box("", `<div class="empty fhint">${t("hint_price2")}</div>`);
    if (d.approx) html += `<div class="empty" style="font-size:12px;opacity:.55;padding:0 4px 8px">${t("approx")}</div>`;
    return { html, charts };
  }

  /* ===== Power ===== */
  _power(d, rg) {
    const m = this.m, lang = this.lang, x = d.ids[m.entity], main = x.main, prev = x.prev;
    const tot = sumWh(main), ptot = sumWh(prev), pk = peakOf(main, true), avg = wMean(main);
    const idle = Number(m.config.idle_threshold);
    let act = 0; main.forEach((b) => { if (b.v !== null && Math.abs(b.v) >= idle) act += b.d || b.b - b.a; });
    const kc = m.c1, t = (k, v) => this._t(k, v);
    let ins = t(`p_${m.kindKey in KINDS ? m.kindKey : "generic"}`, { r: this._rt("rl", rg), e: fE(tot, lang), pct: this._pct(Math.abs(tot), Math.abs(ptot)) }) + (pk && pk.v > 0 ? t("peak_at", { p: fPs(pk.v, lang), w: this._when(pk.t) }) : "");
    // money: energy per bucket times its price
    const pc = m.price, role = m.role, cur = curOf(m.hass, pc), M = (v) => fMoney(v, lang, cur), P = (v) => fPx(v, lang, cur);
    let eur = null, perT = null, eurBars = null;
    if (pc && role) {
      const kind = role === "income" ? "sell" : "buy", ps = m.pid ? d.ids[m.pid]?.main : null;
      const get = (id, t) => { if (!ps) return null; let v = null; for (const b of ps) { if (b.a > t) break; if (b.v !== null) v = b.v; } return v; };
      const cost = (b) => { const px = wowPxAvg(pc, b.a, b.b, kind, get); return px === null ? null : (Math.abs(b.wh || 0) / 1000) * px; };
      eur = 0; let any = false;
      main.forEach((b) => { const c2 = cost(b); if (c2 !== null) { eur += c2; any = true; } });
      if (!any) eur = null;
      eurBars = x.bars.map((bar) => main.filter((b) => b.t >= bar.a && b.t < bar.b).reduce((s, b) => s + (cost(b) || 0), 0));
      const pu = touOf(pc);
      if (pu && kind === "buy") {
        perT = { u: pu, ks: touKeys(pu) };
        perT.ks.forEach((k) => { perT[k] = { wh: 0, eur: 0 }; });
        main.forEach((b) => { const step = 15 * MIN, w = Math.abs(b.wh || 0) / Math.max(1, Math.round((b.b - b.a) / step)); for (let t = b.a + step / 2; t < b.b; t += step) { const o = perT[touKey(pu, t)]; o.wh += w; o.eur += (w / 1000) * (wowPx(pc, t, "buy") || 0); } });
      }
      if (eur !== null) ins += role === "cost" ? t("cost_was", { m: M(eur), avg: tot > 1 ? ` (${t("avg_s", { a: P(eur / (Math.abs(tot) / 1000)) })})` : "" })
        : role === "income" ? t("earned", { m: M(eur) })
        : t("value_was", { m: M(eur) });
    }
    const stats = this._stats([
      { l: t("energy"), v: fE(tot, lang), s: ptot ? t("prev_e", { e: fE(ptot, lang) }) : "" },
      eur !== null ? { l: t(role === "cost" ? "cost" : role === "income" ? "income" : "value"), v: M(eur), s: tot > 1 ? t("avg_s", { a: P(eur / (Math.abs(tot) / 1000)) }) : "", c: role === "income" ? "74,222,128" : undefined } : null,
      { l: t("peak"), v: pk ? fPs(pk.v, lang) : "–", s: pk ? (rg.ms <= DAY ? fTime(pk.t, lang) : `${fWd(pk.t, lang)} ${fTime(pk.t, lang)}`) : "" },
      { l: t("average"), v: fPs(avg, lang) },
      { l: t("active_time"), v: fDur(act), s: t("above", { p: fPs(idle, lang) }) },
    ]);
    const charts = [{ sel: ".c1", spec: {
      t0: d.t0, t1: d.t1, h: 240, now: true, yfmt: kfmt(lang),
      mark: pk && pk.v > 0 ? { t: pk.t, v: pk.v, label: fPs(pk.v, lang) } : null,
      series: [
        ...(x.band ? [{ kind: "band", pts: main.map((b) => [b.t, b.v, b.min, b.max]), color: kc, noTip: true }] : []),
        { kind: "dash", name: t("prev"), pts: prev.map((b) => [b.t, b.v]), color: "rgba(255,255,255,.55)", fmt: (v) => fPs(v, lang) },
        { kind: "area", name: "", pts: main.map((b) => [b.t, b.v, b]), color: kc, color2: m.c2, fmt: (v) => fPs(v, lang) },
      ],
    } }];
    const bars = x.bars, barT = t(rg.bar === "day" ? "e_day" : rg.bar === HR ? "e_hour" : "e_15");
    charts.push({ sel: ".c2", bars: true, spec: {
      h: 180, cats: bars.map((b) => ({ t: b.t, a: b.a, b: b.b })),
      series: [{ v: bars.map((b) => b.wh), color: kc, color2: m.c2, fmt: (v) => fE(v, lang) }],
      ...(eurBars ? { tip: (c) => { const i = bars.findIndex((b) => b.a === c.a); return `${this._barTip(c, rg)}${i >= 0 && eurBars[i] > 0.0005 ? ` · ${M(eurBars[i])}` : ""}`; } } : {}),
      yfmt: (v) => (Math.abs(v) >= 1000 ? fnum(v / 1000, v % 1000 ? 1 : 0, lang) : fnum(v, 0, lang)), yunit: Math.max(...bars.map((b) => b.wh)) >= 1000 ? "kWh" : "Wh",
      lab: (c, i) => this._barLab(c, i, rg), ...(eurBars ? {} : { tip: (c) => this._barTip(c, rg) }),
    } });
    const bmax = bars.reduce((a, b) => (b.wh > (a?.wh ?? -1) ? b : a), null);
    const bIns = bmax && bmax.wh > 0 ? `<div class="empty" style="margin-top:6px">${t(rg.bar === "day" ? "best_day_e" : "best_slot", { t: this._barTip(bmax, rg), e: fE(bmax.wh, lang) })}</div>` : "";
    return {
      html: this._box("", `<div class="ins">${ins}</div>`)
        + this._box(t("power"), `<div class="chart c1"></div>`, this._leg([[kc, t("now_c")], ["#fff", t("prev_period"), true]]))
        + this._box(barT, `<div class="chart c2"></div>${bIns}`)
        + (perT && dearWh(perT) < 1 && perT.valley.wh > 1 ? this._box(t("by_period"), `<div class="tdbar"><i style="flex:1;background:rgb(${TD_COL.valley})"></i></div><div class="empty" style="margin-top:8px">${t("p_all_valley", { v: `<b style="color:rgb(${TD_COL.valley})">${touName(perT.u, "valley", t)}</b>`, e: fE(perT.valley.wh, lang), m: M(perT.valley.eur) })}</div>`) : "")
        + (perT && dearWh(perT) >= 1 ? (() => { const all = perT.ks.reduce((a, k) => a + perT[k].wh, 0); return this._box(t("by_period"), this._stats(perT.ks.map((k) => ({ l: capFirst(touName(perT.u, k, t)), v: fE(perT[k].wh, lang), s: `${Math.round((perT[k].wh / all) * 100)} % · ${M(perT[k].eur)}`, c: TD_COL[k] }))) + `<div class="tdbar">${perT.ks.map((k) => `<i style="flex:${Math.max(0.001, perT[k].wh)};background:rgb(${TD_COL[k]})"></i>`).join("")}</div>`); })() : "")
        + this._box(t("summary"), stats)
        + (role && !pc ? this._box("", `<div class="empty fhint">${t("hint_price3")}</div>`) : ""),
      charts,
    };
  }
  _barLab(c, i, rg) {
    const lang = this.lang;
    if (rg.bar === "day") return rg.days <= 7 ? fWd(c.a, lang) : new Date(c.a).getDate() + "";
    const h = new Date(c.a);
    return rg.bar === HR ? WI.hour(h, lang) : h.getMinutes() === 0 ? WI.hour(h, lang) : "";
  }
  _barTip(c, rg) {
    const lang = this.lang;
    if (rg.bar === "day") return `${fWd(c.a, lang)} ${fDay(c.a, lang)}`;
    return `${fTime(c.a, lang)}–${fTime(c.b, lang)}`;
  }

  /* ===== Battery ===== */
  _battery(d, rg) {
    const m = this.m, c = m.config, lang = this.lang, S = m.S;
    const soc = d.ids[m.entity], main = soc.main;
    const lo = lowOf(main), hi = peakOf(main, true);
    const first = main.find((b) => b.v !== null), last = [...main].reverse().find((b) => b.v !== null);
    // Net power (+ charge, - discharge)
    let net = null, cb = null, db = null;
    if (c.power_entity) {
      const p = d.ids[c.power_entity];
      net = p.main.map((b) => [b.t, b.v, b]);
      cb = p.bars.map((b) => (b.v !== null && b.v > 0 ? b.wh : 0));
      db = p.bars.map((b) => (b.v !== null && b.v < 0 ? b.wh : 0));
      var bars = p.bars;
    } else if (c.charge_entity || c.discharge_entity) {
      const ch = c.charge_entity ? d.ids[c.charge_entity] : null, di = c.discharge_entity ? d.ids[c.discharge_entity] : null;
      const ref = (ch || di).main;
      net = ref.map((b, i) => { const a = ch ? ch.main[i].v : 0, z = di ? di.main[i].v : 0; return [b.t, a === null && z === null ? null : (a || 0) - (z || 0), b]; });
      const rb = (ch || di).bars;
      cb = rb.map((b, i) => (ch ? ch.bars[i].wh : 0));
      db = rb.map((b, i) => (di ? -di.bars[i].wh : 0));
      var bars = rb;
    }
    const inWh = cb ? cb.reduce((a, b) => a + b, 0) : null, outWh = db ? -db.reduce((a, b) => a + b, 0) : null;
    const cap = wowCap(m.hass, c).kwh || 0, t = (k, v) => this._t(k, v);
    let ins = "";
    if (first && last) {
      const dd = last.v - first.v, ab = { r: this._rt("rl", rg), a: fnum(first.v, 0, lang), b: fnum(last.v, 0, lang) };
      ins += t(Math.abs(dd) < 1 ? "b_stable" : dd > 0 ? "b_up" : "b_down", ab);
      ins += lo ? t("b_min", { n: fnum(lo.v, 0, lang), w: this._when(lo.t) }) : ".";
    }
    if (inWh !== null) ins += t("b_inout", { a: fE(inWh, lang), b: fE(outWh, lang) });
    const stats = this._stats([
      { l: t("min"), v: lo ? `${fnum(lo.v, 0, lang)} %` : "–", s: lo ? this._tipT(lo.t) : "", c: socRgb(lo?.v) },
      { l: t("max"), v: hi ? `${fnum(hi.v, 0, lang)} %` : "–", s: hi ? this._tipT(hi.t) : "", c: socRgb(hi?.v) },
      inWh !== null ? { l: t("charged"), v: fE(inWh, lang), c: "74,222,128" } : null,
      outWh !== null ? { l: t("discharged"), v: fE(outWh, lang), c: "56,189,248" } : null,
      (() => { const dd = wowDay(); return dd && rg.ms <= DAY ? { l: t("saving_today"), v: fMoney(dd.bat, lang, curOf(m.hass, wowPriceCfg({}))), s: t("per_flow"), c: "74,222,128" } : null; })(),
      cap > 0 && outWh !== null ? { l: t("eq_cycles"), v: fnum(outWh / 1000 / cap, 2, lang), s: t("capacity_n", { n: fnum(cap, 1, lang) }) } : null,
    ]);
    const stops = SOC_STOPS.map(([v]) => [v, `rgb(${socRgb(v)})`]);
    const charts = [{ sel: ".c1", spec: {
      t0: d.t0, t1: d.t1, h: 230, min: 0, max: 100, now: true, yfmt: (v) => `${fnum(v, 0, lang)}%`, ticks: 4,
      refs: Number(c.reserve) > 0 ? [[Number(c.reserve), t("reserve_ref")]] : [],
      series: [
        ...(soc.band ? [{ kind: "band", pts: main.map((b) => [b.t, b.v, b.min, b.max]), color: "#fff", noTip: true }] : []),
        { kind: "area", name: t("charge"), pts: main.map((b) => [b.t, b.v, b]), vstops: stops, fmt: (v) => `${fnum(v, 0, lang)} %` },
      ],
    } }];
    let html = this._box("", `<div class="ins">${ins}</div>`) + this._box(t("soc_title"), `<div class="chart c1"></div>`);
    if (net) {
      charts.push({ sel: ".c2", spec: {
        t0: d.t0, t1: d.t1, h: 200, now: true, base: 0, yfmt: kfmt(lang),
        series: [
          { kind: "area", name: t("charge"), pts: onlyActive(net.map((p) => [p[0], p[1] === null ? null : Math.max(0, p[1])])), color: "#4ADE80", noTip: true },
          { kind: "area", name: t("discharge"), pts: onlyActive(net.map((p) => [p[0], p[1] === null ? null : Math.min(0, p[1])])), color: "#38BDF8", noTip: true },
          { kind: "none", name: "", pts: net, fmt: (v) => (v > 0 ? `${t("charging")} ${fPs(v, lang)}` : v < 0 ? `${t("discharging")} ${fPs(-v, lang)}` : t("idle")) },
        ],
      } });
      charts.push({ sel: ".c3", bars: true, spec: {
        h: 180, cats: bars.map((b) => ({ t: b.t, a: b.a, b: b.b })),
        series: [{ v: cb, color: "#4ADE80", color2: "#10B981", name: t("charged"), fmt: (v) => fE(v, lang) }, { v: db, color: "#38BDF8", color2: "#0284C7", name: t("discharged"), fmt: (v) => fE(-v, lang) }],
        yfmt: (v) => (Math.abs(v) >= 1000 ? fnum(Math.abs(v) / 1000, v % 1000 ? 1 : 0, lang) : fnum(Math.abs(v), 0, lang)),
        lab: (cc, i) => this._barLab(cc, i, rg), tip: (cc) => this._barTip(cc, rg),
      } });
      html += this._box(t("bat_power"), `<div class="chart c2"></div>`, this._leg([["#4ADE80", t("charge")], ["#38BDF8", t("discharge")]]));
      html += this._box(t(rg.bar === "day" ? "e_day" : "e_slot"), `<div class="chart c3"></div>`, this._leg([["#4ADE80", t("charged_f")], ["#38BDF8", t("discharged_f")]]));
    }
    html += this._box(t("summary"), stats);
    if (!net) html += this._box("", `<div class="empty">${t("hint_bat")}</div>`);
    return { html, charts };
  }

  /* ===== interactive time chart ===== */
  _tchart(host, spec) {
    const W = host.clientWidth;
    if (W < 80) return;
    const gid = `t${++EWC_GID}`, H = spec.h || 220, padL = 40, padR = 10, top = 34, bottom = 22, plotH = H - top - bottom, plotW = W - padL - padR;
    const { t0, t1 } = spec, X = (t) => padL + ((t - t0) / (t1 - t0)) * plotW;
    const vals = [];
    spec.series.forEach((s) => s.pts.forEach((p) => { [p[1], s.kind === "band" ? p[2] : null, s.kind === "band" ? p[3] : null].forEach((v) => { if (v !== null && v !== undefined && !isNaN(v)) vals.push(v); }); }));
    if (!vals.length) { host.innerHTML = '<div class="empty"></div>'; host.firstChild.textContent = this._t("no_data_period"); return; }
    let mn = spec.min ?? Math.min(0, ...vals), mx = spec.max ?? Math.max(...vals);
    if (mx - mn < 1e-6) mx = mn + 1;
    const tk = niceTicks(mn, mx, spec.ticks || 4), lo = spec.min ?? tk.lo, hi = spec.max ?? tk.hi;
    const Y = (v) => top + (1 - (v - lo) / (hi - lo || 1)) * plotH;
    const base = spec.base ?? (lo <= 0 && hi >= 0 ? 0 : lo);
    let defs = "", s = "";
    tk.ticks.filter((v) => v >= lo - 1e-9 && v <= hi + 1e-9).forEach((v) => {
      s += `<line x1="${padL}" x2="${W - padR}" y1="${f1(Y(v))}" y2="${f1(Y(v))}" stroke="rgba(255,255,255,${v === 0 ? 0.22 : 0.08})"/>`;
      s += `<text class="ax" x="${padL - 6}" y="${f1(Y(v) + 3.5)}" text-anchor="end">${spec.yfmt ? spec.yfmt(v) : v}</text>`;
    });
    (spec.refs || []).filter(([v]) => v >= lo && v <= hi).forEach(([v, l]) => { s += `<line x1="${padL}" x2="${W - padR}" y1="${f1(Y(v))}" y2="${f1(Y(v))}" stroke="#FB7185" stroke-dasharray="4 4" opacity=".7"/><text class="ax" x="${W - padR - 2}" y="${f1(Y(v) - 4)}" text-anchor="end" style="fill:#FB7185;opacity:.9">${l}</text>`; });
    // time axis
    const span = t1 - t0, lang = this.lang;
    if (span <= 26 * HR) {
      const step = span <= 7 * HR ? HR : 3 * HR, d0 = new Date(t0); d0.setMinutes(0, 0, 0);
      let t = d0.getTime() + HR;
      while (new Date(t).getHours() % (step / HR)) t += HR;
      for (; t < t1 - 15 * MIN; t += step) {
        const hh = new Date(t).getHours();
        s += `<line x1="${f1(X(t))}" x2="${f1(X(t))}" y1="${top}" y2="${top + plotH}" stroke="rgba(255,255,255,${hh === 0 ? 0.18 : 0.05})"/>`;
        s += `<text class="xl" x="${f1(X(t))}" y="${H - 5}" text-anchor="middle">${hh === 0 ? fWd(t, lang) : WI.hour(t, lang)}</text>`;
      }
    } else {
      const every = span > 10 * DAY ? Math.ceil(span / DAY / Math.max(4, plotW / 60)) : 1;
      let t = startOfDay(t0) + DAY, i = 0;
      for (; t < t1; t += DAY, i++) {
        s += `<line x1="${f1(X(t))}" x2="${f1(X(t))}" y1="${top}" y2="${top + plotH}" stroke="rgba(255,255,255,.05)"/>`;
        if (i % every === 0) { const tm = span > 10 * DAY ? t : t + 12 * HR; if (tm < t1) s += `<text class="xl" x="${f1(X(tm))}" y="${H - 5}" text-anchor="middle">${span > 10 * DAY ? fDay(t, lang) : fWd(t, lang)}</text>`; }
      }
    }
    const lines = [];
    spec.series.forEach((se, si) => {
      const P = se.pts.map((p) => [X(p[0]), p[1] === null || p[1] === undefined ? null : Y(p[1])]);
      if (se.kind === "none") { lines.push({ se, P }); return; }
      if (se.kind === "band") {
        const ok = se.pts.filter((p) => p[2] !== null && p[3] !== null);
        if (ok.length > 1) {
          const up = ok.map((p) => [X(p[0]), Y(p[3])]), dn = ok.map((p) => [X(p[0]), Y(p[2])]).reverse();
          s += `<path class="band" d="${monoPath(up)} L${monoPath(dn).slice(1)} Z" fill="${se.color}" opacity=".12"/>`;
        }
        return;
      }
      let stroke = se.color, fill = se.color;
      if (se.vstops) {
        const st = se.vstops.map(([v, c]) => `<stop offset="${clamp((hi - v) / (hi - lo), 0, 1).toFixed(3)}" stop-color="${c}"/>`).reverse().join("");
        defs += `<linearGradient id="${gid}v${si}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${f1(Y(hi))}" y2="${f1(Y(lo))}">${st}</linearGradient>`;
        stroke = `url(#${gid}v${si})`; fill = stroke;
      } else if (se.color2) {
        defs += `<linearGradient id="${gid}h${si}" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="${se.color2}"/><stop offset="1" stop-color="${se.color}"/></linearGradient>`;
        stroke = `url(#${gid}h${si})`;
      }
      if (se.kind === "area") {
        const up = !se.pts.some((p) => p[1] !== null && p[1] < base);
        // Fill fading towards the baseline (above or below)
        const ya = up ? top : Y(base), yb = up ? Y(base) : top + plotH;
        defs += `<linearGradient id="${gid}q${si}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${f1(ya)}" y2="${f1(yb)}"><stop offset="0" stop-color="#fff" stop-opacity="${up ? 0.5 : 0.02}"/><stop offset="1" stop-color="#fff" stop-opacity="${up ? 0.02 : 0.5}"/></linearGradient><mask id="${gid}m${si}"><rect x="0" y="0" width="${f1(W)}" height="${H}" fill="url(#${gid}q${si})"/></mask>`;
      }
      runs(P).forEach((r) => {
        if (r.length < 2) return;
        const dd = monoPath(r);
        if (se.kind === "area") s += `<path class="area" d="${dd} L${f1(r[r.length - 1][0])} ${f1(Y(base))} L${f1(r[0][0])} ${f1(Y(base))}Z" fill="${fill}" mask="url(#${gid}m${si})"/>`;
        s += `<path class="${se.kind === "dash" ? "" : "crv"}" d="${dd}" ${se.kind === "dash" ? 'stroke-dasharray="4 4"' : 'pathLength="1"'} fill="none" stroke="${stroke}" stroke-width="${se.kind === "dash" ? 1.5 : 2.6}" stroke-linecap="round" stroke-linejoin="round"${se.kind === "dash" ? "" : ` style="filter:drop-shadow(0 0 5px rgba(var(--rgb),.6))"`}/>`;
      });
      if (!se.noTip) lines.push({ se, P });
    });
    if (spec.mark) {
      const mx2 = X(spec.mark.t), my = Y(spec.mark.v), lx = clamp(mx2, padL + 30, W - padR - 30);
      s += `<g class="pk"><circle class="pr" cx="${f1(mx2)}" cy="${f1(my)}" r="4" fill="rgb(var(--rgb))"/><circle cx="${f1(mx2)}" cy="${f1(my)}" r="4" fill="#fff"/></g>`;
      if (my - top > 14) s += `<text x="${f1(lx)}" y="${f1(my - 10)}" text-anchor="middle" font-size="11" font-weight="600" opacity=".9">${spec.mark.label}</text>`;
    }
    if (spec.now) s += `<line x1="${f1(X(t1))}" x2="${f1(X(t1))}" y1="${top}" y2="${top + plotH}" stroke="rgba(255,255,255,.25)"/>`;
    s += `<line class="cur" x1="0" x2="0" y1="${top - 4}" y2="${top + plotH}" style="display:none"/>`;
    lines.forEach((l, j) => { s += `<circle class="cd" data-j="${j}" r="4.5" cx="0" cy="0" style="display:none" fill="${l.se.kind === "dash" ? "#fff" : l.se.vstops ? "#fff" : l.se.color || "#fff"}"/>`; });
    host.innerHTML = `<svg viewBox="0 0 ${f1(W)} ${H}" height="${H}"><defs>${defs}</defs>${s}</svg><div class="tip" style="display:none"></div>`;
    const svg = host.querySelector("svg"), tip = host.querySelector(".tip"), cur = host.querySelector(".cur"), dots = [...host.querySelectorAll(".cd")];
    const near = (pts, t) => { let a = 0, b = pts.length - 1; if (b < 0) return -1; while (b - a > 1) { const mid = (a + b) >> 1; if (pts[mid][0] < t) a = mid; else b = mid; } return Math.abs(pts[a][0] - t) <= Math.abs(pts[b][0] - t) ? a : b; };
    const show = (e) => {
      const r = svg.getBoundingClientRect(), x = clamp(e.clientX - r.left, padL, W - padR), t = t0 + ((x - padL) / plotW) * (t1 - t0);
      const main = lines.find((l) => l.se.kind !== "dash") || lines[0];
      if (!main) return;
      const i = near(main.se.pts, t);
      if (i < 0) return;
      const tt = main.se.pts[i][0], xx = X(tt);
      cur.style.display = ""; cur.setAttribute("x1", f1(xx)); cur.setAttribute("x2", f1(xx));
      let html = `<b>${this._tipT(tt, main.se.pts[i][2])}</b>`;
      lines.forEach((l, j) => {
        const k = near(l.se.pts, tt), v = k >= 0 ? l.se.pts[k][1] : null;
        dots[j].style.display = v === null || v === undefined || l.se.kind === "none" ? "none" : "";
        if (v !== null && v !== undefined) {
          dots[j].setAttribute("cx", f1(X(l.se.pts[k][0]))); dots[j].setAttribute("cy", f1(Y(v)));
          const col = l.se.vstops ? `rgb(${socRgb(v)})` : l.se.kind === "dash" ? "rgba(255,255,255,.6)" : l.se.kind === "none" ? (v > 0 ? "#4ADE80" : v < 0 ? "#38BDF8" : "#888") : l.se.color;
          html += `<span class="ti"><i style="background:${col}"></i>${l.se.name ? `${esc(l.se.name)} ` : ""}<b>${l.se.fmt ? l.se.fmt(v) : fnum(v, 1, lang)}</b></span>`;
        }
      });
      tip.innerHTML = html; tip.style.display = "";
      const tw = tip.offsetWidth; tip.style.left = `${clamp(xx, tw / 2, W - tw / 2)}px`;
    };
    const hide = () => { cur.style.display = "none"; tip.style.display = "none"; dots.forEach((d) => { d.style.display = "none"; }); };
    host.onpointermove = show; host.onpointerdown = show;
    host.onpointerleave = hide;
    host.onpointerup = (e) => { if (e.pointerType !== "mouse") setTimeout(hide, 1800); };
  }

  /* ===== interactive bars ===== */
  _bchart(host, spec) {
    const W = host.clientWidth;
    if (W < 80) return;
    const gid = `b${++EWC_GID}`, H = spec.h || 180, padL = 40, padR = 10, top = 30, bottom = 22, plotH = H - top - bottom, plotW = W - padL - padR;
    const n = spec.cats.length;
    if (!n) { host.innerHTML = '<div class="empty"></div>'; host.firstChild.textContent = this._t("no_data"); return; }
    let all = spec.series.flatMap((s) => s.v).filter((v) => v !== null);
    const accP = new Array(n).fill(0), accN = new Array(n).fill(0);
    if (spec.stack) { all = []; for (let i = 0; i < n; i++) { let p = 0, q = 0; spec.series.forEach((se) => { const v = se.v[i] || 0; if (v > 0) p += v; else q += v; }); all.push(p, q); } }
    let mx = Math.max(0, ...all), mn = Math.min(0, ...all);
    if (mx - mn < 1e-6) mx = 1;
    const tk = niceTicks(mn, mx, 3), lo = tk.lo, hi = tk.hi;
    const Y = (v) => top + (1 - (v - lo) / (hi - lo || 1)) * plotH;
    const cw = plotW / n, bw = Math.max(2, Math.min(cw * 0.62, 26));
    let defs = "", s = "";
    tk.ticks.forEach((v) => {
      s += `<line x1="${padL}" x2="${W - padR}" y1="${f1(Y(v))}" y2="${f1(Y(v))}" stroke="rgba(255,255,255,${v === 0 ? 0.22 : 0.08})"/>`;
      s += `<text class="ax" x="${padL - 6}" y="${f1(Y(v) + 3.5)}" text-anchor="end">${spec.yfmt ? spec.yfmt(v) : v}</text>`;
    });
    if (spec.yunit) s += `<text class="ax" x="${padL - 6}" y="${top - 12}" text-anchor="end">${spec.yunit}</text>`;
    spec.series.forEach((se, si) => {
      defs += `<linearGradient id="${gid}${si}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${se.color}"/><stop offset="1" stop-color="${se.color2 || se.color}" stop-opacity=".75"/></linearGradient>`;
      se.v.forEach((v, i) => {
        if (v === null || Math.abs(v) < 1e-9) return;
        let b0 = 0;
        if (spec.stack) { if (v > 0) { b0 = accP[i]; accP[i] += v; } else { b0 = accN[i]; accN[i] += v; } }
        const y0 = Y(b0), y1 = Y(b0 + v), x = padL + cw * i + (cw - bw) / 2;
        const yy = Math.min(y0, y1), hh = Math.max(spec.stack ? 0.5 : 1.5, Math.abs(y1 - y0));
        s += `<rect class="bar${v < 0 ? " neg" : ""}" data-i="${i}" style="animation-delay:${(i * (0.5 / n)).toFixed(3)}s" x="${f1(x)}" y="${f1(yy)}" width="${f1(bw)}" height="${f1(hh)}" rx="${Math.min(4, bw / 3).toFixed(1)}" fill="url(#${gid}${si})"/>`;
      });
    });
    const every = Math.max(1, Math.ceil(n / Math.max(1, plotW / 34)));
    spec.cats.forEach((c, i) => { if (i % every) return; const l = spec.lab(c, i); if (l) s += `<text class="xl" x="${f1(padL + cw * (i + 0.5))}" y="${H - 5}" text-anchor="middle">${l}</text>`; });
    host.innerHTML = `<svg viewBox="0 0 ${f1(W)} ${H}" height="${H}"><defs>${defs}</defs>${s}</svg><div class="tip" style="display:none"></div>`;
    const svg = host.querySelector("svg"), tip = host.querySelector(".tip"), rects = [...host.querySelectorAll(".bar")];
    const show = (e) => {
      const r = svg.getBoundingClientRect(), i = clamp(Math.floor((e.clientX - r.left - padL) / cw), 0, n - 1);
      host.classList.add("hov");
      rects.forEach((b) => b.classList.toggle("hl", +b.dataset.i === i));
      tip.innerHTML = `<b>${spec.tip(spec.cats[i])}</b>` + (spec.tipOnly ? [] : spec.series).filter((se) => !spec.stack || Math.abs(se.v[i] || 0) > 1e-9).map((se) => `<span class="ti"><i style="background:${se.color}"></i>${se.name ? `${se.name} ` : ""}<b>${se.fmt(se.v[i] ?? 0)}</b></span>`).join("");
      tip.style.display = "";
      const tw = tip.offsetWidth, x = padL + cw * (i + 0.5);
      tip.style.left = `${clamp(x, tw / 2, W - tw / 2)}px`;
    };
    const hide = () => { host.classList.remove("hov"); rects.forEach((b) => b.classList.remove("hl")); tip.style.display = "none"; };
    host.onpointermove = show; host.onpointerdown = show; host.onpointerleave = hide;
    host.onpointerup = (e) => { if (e.pointerType !== "mouse") setTimeout(hide, 1800); };
  }
}

/* =====================================================================
 * Battery health card
 * ===================================================================== */
const CHEM = {
  lfp: { lo: 2.5, hi: 3.65, low: 2.9, high: 3.6, label: "LiFePO₄" },
  nmc: { lo: 3.0, hi: 4.25, low: 3.3, high: 4.2, label: "NMC" },
};
/* Health levels: [label key, colour] */
const LVL = [["lvl_0", "74,222,128"], ["lvl_1", "250,204,21"], ["lvl_2", "248,113,113"]];
const sohRgb = (v) => (v === null ? "148,163,184" : v >= 90 ? "74,222,128" : v >= 80 ? "163,230,53" : v >= 70 ? "250,204,21" : "248,113,113");

const HEALTH_CSS = `
.hw .fg{padding:12px 14px 16px}
.hpill{margin-left:auto;flex:none;display:inline-flex;align-items:center;gap:5px;font-size:11.5px;font-weight:600;padding:3px 9px;border-radius:999px;color:rgb(var(--rgb));background:rgba(var(--rgb),.14);padding-left:8px}
.hpill i{width:6px;height:6px;border-radius:50%;background:currentColor;animation:dotp 2s ease-out infinite}.hpill i{position:relative}.hpill i::after{content:"";position:absolute;inset:0;border-radius:50%;background:currentColor;pointer-events:none;animation:dotr 2s ease-out infinite}
.hgrid{display:grid;grid-template-columns:auto minmax(0,1fr);gap:16px;align-items:center;flex:1;min-height:0;margin-top:6px}
.soh{position:relative;width:min(clamp(78px,30cqw,124px),58cqh);aspect-ratio:1;flex:none}
.soh svg{width:100%;height:100%;transform:rotate(-90deg);overflow:visible}
.soh circle{fill:none;stroke-width:7}
.soh .tr{stroke:rgba(255,255,255,.08)}
.soh .ar{stroke:rgb(var(--sr));stroke-linecap:round;transition:stroke-dasharray 1.6s cubic-bezier(.3,1.1,.4,1);filter:drop-shadow(0 0 6px rgba(var(--sr),.7))}
.soh .tk{stroke:rgba(255,255,255,.18);stroke-width:7;stroke-dasharray:1.2 7.2}
.soh .t{position:absolute;inset:0;display:grid;place-content:center;text-align:center;line-height:1.05}
.soh .t b{font-size:clamp(20px,8cqw,30px);font-weight:600;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.soh .t b small{font-size:.5em;opacity:.65;font-weight:500;margin-left:1px}
.soh .t span{font-size:10.5px;opacity:.65;margin-top:3px}
.soh .t em{font-style:normal;font-size:11px;opacity:.85;margin-top:2px;font-weight:500}
.mets{display:flex;flex-direction:column;gap:11px;min-width:0}
.met{min-width:0}
.met .ml{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11.5px;opacity:.7;white-space:nowrap}
.met .mv{display:flex;align-items:baseline;gap:6px;font-size:15px;font-weight:600;margin:2px 0 5px;white-space:nowrap;overflow:hidden;font-variant-numeric:tabular-nums}
.met .mv small{font-size:11px;font-weight:500;opacity:.6}
.ch{font-size:10.5px;font-weight:600;padding:1px 7px;border-radius:999px;background:rgba(var(--c),.16);color:rgb(var(--c));opacity:1}
.hb2{position:relative;height:6px;border-radius:3px;background:rgba(255,255,255,.08)}
.hb2.trk{background:linear-gradient(90deg,rgba(129,140,248,.25),rgba(56,189,248,.25) 21%,rgba(52,211,153,.25) 36%,rgba(163,230,53,.25) 57%,rgba(250,204,21,.25) 71%,rgba(249,115,22,.25) 83%,rgba(239,68,68,.25))}
.hb2 i{position:absolute;top:0;bottom:0;left:0;border-radius:3px;transition:left 1.3s cubic-bezier(.3,1.1,.4,1),width 1.3s cubic-bezier(.3,1.1,.4,1)}
.hb2 b{position:absolute;top:-3px;width:3px;height:12px;border-radius:2px;background:#fff;transform:translateX(-1.5px);transition:left 1.3s cubic-bezier(.3,1.1,.4,1);box-shadow:0 0 6px rgba(255,255,255,.7)}
.pk2{display:flex;gap:6px;flex-wrap:wrap;margin-top:1px}
.pk2 span{font-size:11.5px;padding:3px 8px;border-radius:8px;background:rgba(255,255,255,.07);white-space:nowrap;font-variant-numeric:tabular-nums}
.pk2 span small{opacity:.6;margin-right:3px}
.cellv{display:flex;align-items:flex-end;gap:2px;height:36px;margin-top:10px;flex:none}
.cellv i{flex:1;min-width:2px;border-radius:2px 2px 1px 1px;background:rgba(255,255,255,.22);transition:height 1.2s cubic-bezier(.3,1.1,.4,1),background .6s}
.cellv i.mx{background:#FB923C;box-shadow:0 0 8px rgba(251,146,60,.7)}
.cellv i.mn{background:#38BDF8;box-shadow:0 0 8px rgba(56,189,248,.7)}
@container (max-width:330px){.hgrid{grid-template-columns:1fr}.soh{display:none}}
@container (max-height:280px){.hgrid{margin-top:2px}.mets{gap:8px}.met .mv{font-size:14px;margin:1px 0 4px}
.pk2{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;padding-right:18px;margin-right:-14px;-webkit-mask-image:linear-gradient(90deg,#000 82%,transparent);mask-image:linear-gradient(90deg,#000 82%,transparent);touch-action:pan-x}
.pk2::-webkit-scrollbar{display:none}.pk2 span{flex:none}}
.cmp{display:none;flex-direction:column;flex:1;min-height:0}
.cmp .val{margin-top:7px}
.cmp .cv small{font-size:.42em;font-weight:500;opacity:.6;margin-left:4px;letter-spacing:0}
.cmp .cc{display:flex;gap:5px;margin-top:6px;flex-wrap:nowrap;overflow:hidden}
.cmp .cc span{font-size:11px;font-weight:600;padding:2px 7px;border-radius:999px;background:rgba(var(--c),.15);color:rgb(var(--c));white-space:nowrap}
.cmp .mini{position:absolute;left:0;right:0;bottom:0;height:4px;display:flex;gap:2px;padding:0 12px 8px}
.sz-s .fg{padding:10px 12px 11px}.sz-s .cmp .val{margin-top:4px}.sz-s .cmp .cc{margin-top:5px}
.sz-s .hgrid,.sz-s .cellv{display:none !important}.sz-s .cmp{display:flex}.sz-s .hpill{padding:3px 7px}.sz-s .hpill .hpt{display:none}
@container (min-width:260px){.sz-s .hpill .hpt{display:inline}}
.sz-m .cellv{display:none}
.sz-m .hgrid{margin-top:2px;gap:14px}.sz-m .mets{gap:7px}.sz-m .met .ml{font-size:11px}.sz-m .met .mv{font-size:13.5px;margin:0 0 4px}
.sz-m .hb2{height:4px}.sz-m .hb2 b{top:-3px;height:10px}
.sz-m .soh{width:min(clamp(70px,26cqw,108px),64cqh)}.sz-m .soh .t span{display:none}
.sz-m .pk2{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;padding-right:18px;margin-right:-14px;-webkit-mask-image:linear-gradient(90deg,#000 82%,transparent);mask-image:linear-gradient(90deg,#000 82%,transparent);touch-action:pan-x}
.sz-m .pk2::-webkit-scrollbar{display:none}.sz-m .pk2 span{flex:none;font-size:11px;padding:2px 7px}
@container (max-height:178px){.sz-m .pk2{display:none}}
@container (max-width:250px){.cmp .cc span:nth-child(n+3){display:none}}
`;

class BatteryHealthWowCard extends EwcBase {
  // a new card starts with the battery Home Assistant already has, when there is one
  static getStubConfig(hass) { const d = globalThis.__wowBms?.devices(hass)?.[0]; return d ? { ...d.cfg } : { soh_entity: "sensor.battery_soh" }; }
  setConfig(c) {
    if (!c || !(c.soh_entity || c.cell_voltage_min_entity || c.cell_voltage_max_entity || c.cell_temp_max_entity || c.cell_entities)) {
      throw new Error(T(WI.lang(this._hass, c), "err_health"));
    }
    this._config = { chemistry: "lfp", delta_warn: 30, delta_alert: 60, temp_warn: 38, temp_alert: 45, cold_warn: 8, cold_alert: 0, soh_warn: 85, soh_alert: 70, animations: true, tap_action: "history", ...c };
    this._config.animations = globalThis.__wowSettings.anim(this, c); // card > device > home > default
    this.__wowCfg = c; this.__pk = JSON.stringify(this._priceOf(c));
    this._config.entity = c.soh_entity || c.cell_voltage_max_entity || c.cell_voltage_min_entity || c.cell_temp_max_entity || (c.cell_entities || [])[0];
    this._build();
    if (this._hass) this._update();
  }
  get _layout() { const c = this._config || {}; return ["small", "medium", "large"].includes(c.layout) ? c.layout : c.compact ? "small" : "auto"; }
  getGridOptions() {
    const L = this._layout;
    if (L === "small") return { columns: 6, rows: 2, min_columns: 3, min_rows: 2 };
    if (L === "medium") return { columns: 12, rows: 3, min_columns: 6, min_rows: 2 };
    return { columns: 12, rows: (this._config?.cell_entities || []).length ? 5 : 4, min_columns: 3, min_rows: 2 };
  }
  _sizeClass() {
    if (!this._card) return;
    const L = this._layout, h = this._card.clientHeight;
    const sz = L === "small" ? "s" : L === "medium" ? "m" : L === "large" ? "l" : !h ? "l" : h <= 150 ? "s" : h <= 205 ? "m" : "l";
    if (sz !== this._sz) { const had = this._sz; if (had) this._card.classList.remove(`sz-${had}`); this._card.classList.add(`sz-${sz}`); this._sz = sz; if (had) wowPop(this._card); }
  }
  getCardSize() { return 4; }
  get _chem() { return CHEM[this._config.chemistry] || CHEM.lfp; }
  _fetch() { this._fetchedAt = Date.now(); }
  _renderSpark() {}
  _cells() { return (this._config.cell_entities || []).map((e) => (typeof e === "string" ? e : e.entity)); }
  _temps() { return (this._config.temp_entities || []).map((e) => (typeof e === "string" ? { entity: e, name: this._hass?.states[e]?.attributes?.friendly_name || e } : e)); }
  _all() {
    const c = this._config;
    return [c.soh_entity, c.cycles_entity, c.soc_entity, c.cell_voltage_min_entity, c.cell_voltage_max_entity, c.cell_voltage_delta_entity, c.cell_temp_min_entity, c.cell_temp_max_entity, c.voltage_entity, c.current_entity, c.power_entity, c.capacity_entity,
      c.installed_capacity_entity, c.cell_voltage_max_id_entity, c.cell_voltage_min_id_entity, c.cell_temp_max_id_entity, c.cell_temp_min_id_entity, c.modules_online_entity, c.modules_offline_entity, c.modules_blocking_charge_entity, c.modules_blocking_discharge_entity,
      c.charge_current_limit_entity, c.discharge_current_limit_entity, c.charge_voltage_limit_entity, c.low_voltage_limit_entity, c.charged_energy_entity, c.discharged_energy_entity,
      ...(c.alarm_entities || []), ...this._cells(), ...this._temps().map((t) => t.entity)].filter(Boolean);
  }
  set hass(h) {
    globalThis.__wowSettings.hass(h);
    const old = this._hass;
    this._hass = h;
    const rb = !this._card || this._bl !== this._tl;
    if (rb) this._build();
    if (!old || rb || this._all().some((id) => old.states[id] !== h.states[id])) { this._update(); this._replay(); }
    if (this._dlg) this._dlg.refresh();
  }
  _n(id) { return id ? num(this._hass?.states[id]?.state) : null; }
  _u(id) { return String(this._hass?.states[id]?.attributes?.unit_of_measurement || "").toLowerCase(); }
  /* Scale factors to V (cells), mV (delta) or W. */
  _vf(id) { const u = this._u(id), v = this._n(id); return u === "mv" || (!u && v !== null && v > 100) ? 0.001 : 1; }
  _df(id) { const u = this._u(id), v = this._n(id); return u === "v" || (!u && v !== null && v < 1) ? 1000 : 1; }

  _data() {
    const c = this._config, n = (id) => this._n(id);
    const cells = this._cells().map((id) => { const v = n(id); return v === null ? null : v * this._vf(id); });
    const okc = cells.filter((v) => v !== null);
    let vmin = c.cell_voltage_min_entity ? (n(c.cell_voltage_min_entity) ?? null) : null;
    let vmax = c.cell_voltage_max_entity ? (n(c.cell_voltage_max_entity) ?? null) : null;
    if (vmin !== null) vmin *= this._vf(c.cell_voltage_min_entity);
    if (vmax !== null) vmax *= this._vf(c.cell_voltage_max_entity);
    if (vmin === null && okc.length) vmin = Math.min(...okc);
    if (vmax === null && okc.length) vmax = Math.max(...okc);
    let delta = c.cell_voltage_delta_entity ? n(c.cell_voltage_delta_entity) : null;
    if (delta !== null) delta *= this._df(c.cell_voltage_delta_entity);
    else if (vmin !== null && vmax !== null) delta = (vmax - vmin) * 1000;
    const temps = this._temps().map((t) => ({ name: t.name, v: n(t.entity) })).filter((t) => t.v !== null);
    let tmin = n(c.cell_temp_min_entity), tmax = n(c.cell_temp_max_entity);
    if (tmin === null && tmax === null && temps.length) { tmin = Math.min(...temps.map((t) => t.v)); tmax = Math.max(...temps.map((t) => t.v)); }
    if (tmin === null) tmin = tmax; if (tmax === null) tmax = tmin;
    const P = c.power_entity ? (n(c.power_entity) === null ? null : n(c.power_entity) * unitFactor(this._u(c.power_entity))) : null;
    const V = n(c.voltage_entity), I = n(c.current_entity), st = (id) => (id ? this._hass?.states[id]?.state : null);
    const kwh = (id) => { const v = n(id); if (v === null) return null; const u = this._u(id); return u === "wh" ? v / 1000 : u === "mwh" ? v * 1000 : v; };
    const inst = n(c.installed_capacity_entity), nomV = Number(c.nominal_voltage) || (this._chem === CHEM.nmc ? 3.7 : 3.2) * (Number(c.cells_in_series) || 16);
    const capKwh = Number(c.capacity_kwh) || (inst !== null ? (inst * nomV) / 1000 : null);
    const chE = kwh(c.charged_energy_entity), diE = kwh(c.discharged_energy_entity);
    const cyc = n(c.cycles_entity) ?? (diE !== null && capKwh ? diE / capKwh : null);
    const alarms = (c.alarm_entities || []).map((id) => {
      const so = this._hass?.states[id];
      if (!so || ["unavailable", "unknown"].includes(so.state)) return null;
      const s0 = String(so.state).toLowerCase().replace(/[_-]/g, " ").trim();
      const ok = ["no alarm", "ok", "off", "normal", "false", "0", "none", "no", "inactive", "clear"].includes(s0);
      return { id, name: so.attributes?.friendly_name || id, state: so.state, ok, lvl: ok ? 0 : /warn|aviso/.test(s0) ? 1 : 2 };
    }).filter(Boolean);
    const ext = { alarms, capKwh, chE, diE, cycEst: n(c.cycles_entity) === null && cyc !== null, inst, nomV,
      vmaxId: st(c.cell_voltage_max_id_entity), vminId: st(c.cell_voltage_min_id_entity), tmaxId: st(c.cell_temp_max_id_entity), tminId: st(c.cell_temp_min_id_entity),
      modOn: n(c.modules_online_entity), modOff: n(c.modules_offline_entity), blkC: n(c.modules_blocking_charge_entity), blkD: n(c.modules_blocking_discharge_entity),
      ccl: n(c.charge_current_limit_entity), dcl: n(c.discharge_current_limit_entity), cvl: n(c.charge_voltage_limit_entity), lvl: n(c.low_voltage_limit_entity) };
    return { ...ext, soh: n(c.soh_entity), cycles: cyc, soc: n(c.soc_entity), cap: n(c.capacity_entity), capU: this._hass?.states[c.capacity_entity]?.attributes?.unit_of_measurement || "Ah",
      cells, vmin, vmax, delta, tmin, tmax, temps, V, I, P: P ?? (V !== null && I !== null ? V * I : null) };
  }
  _checks(D) {
    const c = this._config, ch = this._chem, out = [], lang = this._lang, t = (k, v) => this._t(k, v), f = (v, d) => fnum(v, d, lang);
    if (D.delta !== null) { const l = D.delta > c.delta_alert ? 2 : D.delta > c.delta_warn ? 1 : 0; out.push({ k: "delta", lvl: l, txt: t(`ck_delta${l}`, { n: f(D.delta, 0) }) }); }
    if (D.vmin !== null && D.vmin < ch.low) out.push({ k: "vlow", lvl: 2, txt: t("ck_vlow", { v: f(D.vmin, 3), l: f(ch.low, 2) }) });
    if (D.vmax !== null && D.vmax > ch.high) out.push({ k: "vhigh", lvl: 1, txt: t("ck_vhigh", { v: f(D.vmax, 3), l: f(ch.high, 2) }) });
    if (D.tmax !== null) {
      if (D.tmax > c.temp_alert) out.push({ k: "hot", lvl: 2, txt: t("ck_hot2", { t: f(D.tmax, 1) }) });
      else if (D.tmax > c.temp_warn) out.push({ k: "hot", lvl: 1, txt: t("ck_hot1", { t: f(D.tmax, 1) }) });
    }
    if (D.tmin !== null) {
      if (D.tmin < c.cold_alert) out.push({ k: "cold", lvl: 2, txt: t("ck_cold2", { l: c.cold_alert, t: f(D.tmin, 1) }) });
      else if (D.tmin < c.cold_warn) out.push({ k: "cold", lvl: 1, txt: t("ck_cold1", { t: f(D.tmin, 1) }) });
    }
    if (D.tmin !== null && D.tmax !== null && !out.some((o) => o.k === "hot" || o.k === "cold")) out.push({ k: "temp", lvl: 0, txt: t("ck_temp0", { a: f(D.tmin, 0), b: f(D.tmax, 0) }) });
    D.alarms.filter((a) => !a.ok).forEach((a) => out.push({ k: "alarm", lvl: a.lvl, txt: t("ck_alarm", { name: a.name, state: a.state }) }));
    if (D.alarms.length && D.alarms.every((a) => a.ok)) out.push({ k: "alarm", lvl: 0, txt: t("ck_alarm0", { n: D.alarms.length }) });
    if (D.modOff !== null && D.modOff > 0) out.push({ k: "mod", lvl: 2, txt: t("ck_mod_off", { n: f(D.modOff, 0) }) });
    if ((D.blkC ?? 0) > 0) out.push({ k: "blk", lvl: 1, txt: t("ck_blk_c", { n: f(D.blkC, 0) }) });
    if ((D.blkD ?? 0) > 0) out.push({ k: "blk", lvl: 1, txt: t("ck_blk_d", { n: f(D.blkD, 0) }) });
    if (D.modOn !== null && !(D.modOff > 0) && !(D.blkC > 0) && !(D.blkD > 0)) out.push({ k: "mod", lvl: 0, txt: t("ck_mod_on", { n: f(D.modOn, 0) }) });
    if (D.V !== null && D.lvl !== null && D.V - D.lvl < 1) out.push({ k: "lowv", lvl: 1, txt: t("ck_lowv", { v: f(D.V, 1), l: f(D.lvl, 1) }) });
    if (D.soh !== null) { const l = D.soh < c.soh_alert ? 2 : D.soh < c.soh_warn ? 1 : 0; out.push({ k: "soh", lvl: l, txt: t(`ck_soh${l}`, { n: f(D.soh, 0) }) }); }
    return out.sort((a, b) => b.lvl - a.lvl);
  }

  _build() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    const c = this._config || {}, nc = this._cells().length, t = (k) => this._t(k);
    this._bl = this._tl;
    this.shadowRoot.innerHTML = `<style>${TILE_CSS}${HEALTH_CSS}</style>
<ha-card class="hw" tabindex="0" role="button">
  <div class="bg"></div><div class="glow"></div><div class="sheen"></div>
  <div class="fg">
    <div class="head"><div class="badge">${icoSvg("health")}</div><div class="name"></div><span class="hpill"><i></i><span class="hpt">–</span></span></div>
    <div class="hgrid">
      <div class="soh"><svg viewBox="0 0 100 100"><circle class="tr" cx="50" cy="50" r="44"/><circle class="tk" cx="50" cy="50" r="44"/><circle class="ar" cx="50" cy="50" r="44" stroke-dasharray="0 400"/></svg>
        <div class="t"><b class="sv">–</b><span class="sl2">${t("soh_l")}</span><em class="cy"></em></div></div>
      <div class="mets">
        <div class="met mv1"><div class="ml"><span>${t("cells")}</span><span class="ch dch" style="--c:74,222,128">–</span></div><div class="mv vv">–</div><div class="hb2"><i class="di"></i></div></div>
        <div class="met mt1"><div class="ml"><span>${t("temperature")}</span><span class="ch tch" style="--c:52,211,153">–</span></div><div class="mv tv">–</div><div class="hb2 trk"><i class="ti"></i><b class="tb1"></b><b class="tb2"></b></div></div>
        <div class="pk2"></div>
      </div>
    </div>
    <div class="cmp"><div class="val cv"><span class="cvn">–</span></div><div class="cc"></div></div>
    ${nc ? `<div class="cellv">${Array.from({ length: nc }, () => "<i></i>").join("")}</div>` : ""}
  </div>
</ha-card>`;
    const $ = (s) => this.shadowRoot.querySelector(s);
    this._card = $("ha-card");
    this._sz = null; this._pkh = null; this._cch = null;
    this._watch(this._card, () => this._sizeClass());
    this._sizeClass();
    this._el = { cvn: $(".cvn"), cc: $(".cc"), name: $(".name"), hpt: $(".hpt"), soh: $(".soh"), ar: $(".ar"), sv: $(".sv"), sl2: $(".sl2"), cy: $(".cy"), mv1: $(".mv1"), mt1: $(".mt1"), dch: $(".dch"), vv: $(".vv"), di: $(".di"), tch: $(".tch"), tv: $(".tv"), ti: $(".ti"), tb1: $(".tb1"), tb2: $(".tb2"), pk: $(".pk2"), cells: [...this.shadowRoot.querySelectorAll(".cellv i")] };
    this._card.addEventListener("click", () => this._onTap());
    this._card.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); this._onTap(); } });
  }

  _update() {
    if (!this._hass || !this._card) return;
    const c = this._config, lang = this._lang, e = this._el, D = this._data(), checks = this._checks(D), t = (k, v) => this._t(k, v);
    const worst = checks.length ? checks[0].lvl : 0;
    e.name.textContent = c.name ?? t("health_name");
    this._card.style.setProperty("--rgb", LVL[worst][1]);
    this._card.style.setProperty("--k", worst ? "0.55" : "0.32");
    this._card.classList.add("on");
    e.hpt.textContent = t(LVL[worst][0]);
    e.hpt.parentElement.title = checks.filter((x) => x.lvl === worst).map((x) => x.txt).join(" · ");
    // ring: SOH, falling back to cycles / SOC
    const C = 2 * Math.PI * 44;
    let ringV = D.soh, ringK = "soh";
    if (ringV === null && D.soc !== null) { ringV = D.soc; ringK = "soc"; }
    e.soh.style.display = ringV === null ? "none" : "";
    e.soh.style.setProperty("--sr", ringK === "soc" ? socRgb(ringV) : sohRgb(ringV));
    requestAnimationFrame(() => e.ar.setAttribute("stroke-dasharray", `${((C * clamp(ringV ?? 0, 0, 100)) / 100).toFixed(1)} 400`));
    e.sv.innerHTML = `${fnum(ringV, 0, lang)}<small>%</small>`;
    e.sl2.textContent = t(`${ringK}_l`);
    e.cy.textContent = D.cycles !== null ? `${D.cycEst ? "≈ " : ""}${t("cycles_n", { n: fnum(D.cycles, 0, lang) })}` : D.soc !== null && ringK === "soh" ? t("soc_n", { n: fnum(D.soc, 0, lang) }) : "";
    // cells
    e.mv1.style.display = D.vmin === null && D.delta === null ? "none" : "";
    if (D.vmin !== null && D.vmax !== null) e.vv.innerHTML = `${fnum(D.vmin, 3, lang)} <small>–</small> ${fnum(D.vmax, 3, lang)} <small>V</small>`;
    else e.vv.innerHTML = D.delta !== null ? `Δ ${fnum(D.delta, 0, lang)} <small>mV</small>` : "–";
    const dl = D.delta === null ? 0 : D.delta > c.delta_alert ? 2 : D.delta > c.delta_warn ? 1 : 0;
    e.dch.style.setProperty("--c", LVL[dl][1]);
    e.dch.textContent = D.delta === null ? "–" : `Δ ${fnum(D.delta, 0, lang)} mV`;
    e.mv1.title = D.vmaxId || D.vminId ? t("hi_lo", { a: D.vmaxId ?? "–", b: D.vminId ?? "–" }) : "";
    e.mt1.title = D.tmaxId || D.tminId ? t("hot_cold", { a: D.tmaxId ?? "–", b: D.tminId ?? "–" }) : "";
    const dw = D.delta === null ? 0 : clamp(D.delta / (c.delta_alert * 1.4), 0.03, 1);
    e.di.style.width = `${(dw * 100).toFixed(1)}%`;
    e.di.style.background = `linear-gradient(90deg,rgb(74,222,128),rgb(${dl ? LVL[dl][1] : "74,222,128"}))`;
    e.di.style.boxShadow = `0 0 8px rgba(${LVL[dl][1]},.6)`;
    // temperature
    e.mt1.style.display = D.tmax === null ? "none" : "";
    if (D.tmax !== null) {
      const same = Math.abs(D.tmax - D.tmin) < 0.05;
      e.tv.innerHTML = same ? `${fnum(D.tmax, 1, lang)} <small>°C</small>` : `${fnum(D.tmin, 1, lang)} <small>–</small> ${fnum(D.tmax, 1, lang)} <small>°C</small>`;
      const tl = checks.find((x) => x.k === "hot" || x.k === "cold")?.lvl || 0;
      e.tch.style.setProperty("--c", tl ? LVL[tl][1] : tempRgb(D.tmax));
      e.tch.textContent = t(tl ? (checks.find((x) => x.k === "hot") ? "t_hot" : "t_cold") : D.tmax < 15 ? "t_cool" : "t_ok");
      const X = (t) => clamp(((t + 10) / 70) * 100, 0, 100);
      e.ti.style.left = `${X(D.tmin).toFixed(1)}%`;
      e.ti.style.width = `${Math.max(1.5, X(D.tmax) - X(D.tmin)).toFixed(1)}%`;
      e.ti.style.background = `linear-gradient(90deg,rgb(${tempRgb(D.tmin)}),rgb(${tempRgb(D.tmax)}))`;
      e.tb1.style.left = `${X(D.tmin).toFixed(1)}%`;
      e.tb2.style.left = `${X(D.tmax).toFixed(1)}%`;
      e.tb1.style.display = same ? "none" : "";
    }
    // pack
    const pk = [];
    if (D.V !== null) pk.push(`<span><small>${t("pack")}</small>${fnum(D.V, 1, lang)} V</span>`);
    if (D.I !== null) pk.push(`<span style="color:${D.I > 0.5 ? "#4ADE80" : D.I < -0.5 ? "#38BDF8" : "inherit"}">${D.I > 0 ? "+" : ""}${fnum(D.I, 1, lang)} A</span>`);
    if (D.P !== null && c.power_entity) pk.push(`<span>${fPs(D.P, lang)}</span>`);
    if (D.cap !== null) pk.push(`<span><small>${t("cap_s")}</small>${fnum(D.cap, 0, lang)}${D.inst !== null ? ` / ${fnum(D.inst, 0, lang)}` : ""} ${esc(D.capU)}</span>`);
    if (D.modOn !== null) pk.push(`<span style="${D.modOff > 0 ? "color:#F87171" : ""}">${t("modules_n", { n: fnum(D.modOn, 0, lang) })}${D.modOff > 0 ? ` · ${fnum(D.modOff, 0, lang)} off` : ""}</span>`);
    if (D.alarms.length) { const bad = D.alarms.filter((a) => !a.ok); pk.unshift(`<span style="color:${bad.length ? "#F87171" : "#4ADE80"}">${bad.length ? `⚠ ${t("alarms_n", { n: bad.length })}` : `✓ ${t("no_alarms")}`}</span>`); }
    D.temps.slice(0, 2).forEach((x) => pk.push(`<span><small>${esc(x.name)}</small>${fnum(x.v, 0, lang)}°</span>`));
    const ph = pk.join("");
    if (ph !== this._pkh) { this._pkh = ph; e.pk.innerHTML = ph; }
    e.pk.style.display = ph ? "" : "none";
    // individual cells
    if (e.cells.length) {
      const ok = D.cells.filter((v) => v !== null);
      const lo = Math.min(...ok), hi = Math.max(...ok), span = Math.max(hi - lo, 0.004);
      const imx = D.cells.indexOf(hi), imn = D.cells.indexOf(lo);
      e.cells.forEach((el, i) => {
        const v = D.cells[i];
        el.style.height = v === null ? "4%" : `${(22 + ((v - lo) / span) * 78).toFixed(1)}%`;
        el.classList.toggle("mx", i === imx && hi - lo > 0.001);
        el.classList.toggle("mn", i === imn && hi - lo > 0.001);
        el.title = v === null ? "" : t("cell_n", { i: i + 1, v: fnum(v, 3, lang) });
      });
    }
    // compact version (6x2)
    const big = c.compact_value || (D.soh !== null ? "soh" : D.delta !== null ? "delta" : "temp");
    e.cvn.innerHTML = big === "delta" ? `${fnum(D.delta, 0, lang)}<small>mV Δ</small>` : big === "temp" ? `${fnum(D.tmax, 1, lang)}<small>°C</small>` : big === "soc" ? `${fnum(D.soc, 0, lang)}<small>% ${t("soc_l")}</small>` : `${fnum(D.soh, 0, lang)}<small>% ${t("soh_l")}</small>`;
    const ch = [];
    if (D.delta !== null && big !== "delta") ch.push([LVL[dl][1], `Δ ${fnum(D.delta, 0, lang)} mV`]);
    if (D.tmax !== null && big !== "temp") { const tl = checks.find((x) => x.k === "hot" || x.k === "cold")?.lvl || 0; ch.push([tl ? LVL[tl][1] : tempRgb(D.tmax), Math.abs(D.tmax - D.tmin) < 0.05 ? `${fnum(D.tmax, 0, lang)} °C` : `${fnum(D.tmin, 0, lang)}–${fnum(D.tmax, 0, lang)} °C`]); }
    if (D.alarms.length) { const bad = D.alarms.filter((a) => !a.ok).length; ch.push([bad ? LVL[2][1] : LVL[0][1], bad ? `⚠ ${bad}` : "✓ BMS"]); }
    else if (D.cycles !== null) ch.push(["148,163,184", `${D.cycEst ? "≈" : ""}${t("cycles_n", { n: fnum(D.cycles, 0, lang) })}`]);
    const chh = ch.map(([col, t]) => `<span style="--c:${col}">${t}</span>`).join("");
    if (chh !== this._cch) { this._cch = chh; e.cc.innerHTML = chh; }
    this._D = D; this._ck = checks;
  }

  _model() {
    const c = this._config, D = this._data(), checks = this._checks(D), worst = checks.length ? checks[0].lvl : 0, fac = {};
    const add = (id, f) => { if (id) fac[id] = f; };
    add(c.cell_voltage_min_entity, this._vf(c.cell_voltage_min_entity));
    add(c.cell_voltage_max_entity, this._vf(c.cell_voltage_max_entity));
    add(c.cell_voltage_delta_entity, this._df(c.cell_voltage_delta_entity));
    add(c.cell_temp_min_entity, 1); add(c.cell_temp_max_entity, 1); add(c.soh_entity, 1);
    add(c.current_entity, 1); add(c.voltage_entity, 1);
    this._temps().forEach((t) => add(t.entity, 1));
    return {
      type: "health", card: this, hass: this._hass, config: c, lang: this._lang, tl: this._tl, entity: c.entity,
      name: c.name ?? this._t("health_name"), rgb: LVL[worst][1], c1: `rgb(${LVL[worst][1]})`, c2: "#0EA5E9",
      D, checks, worst, ids: Object.keys(fac), fac, temps: this._temps(), chem: this._chem,
    };
  }
}

/* ---- Dialog panels for battery health ---- */
EnergyWowDialog.prototype._heroHealth = function () {
  const m = this.m, D = m.D, lang = this.lang, C = 2 * Math.PI * 44, t = (k, v) => this._t(k, v);
  const ring = D.soh ?? D.soc;
  return `<div class="soh" style="width:96px;--sr:${sohRgb(D.soh)}"><svg viewBox="0 0 100 100"><circle class="tr" cx="50" cy="50" r="44"/><circle class="tk" cx="50" cy="50" r="44"/><circle class="ar" cx="50" cy="50" r="44" stroke-dasharray="${((C * clamp(ring ?? 0, 0, 100)) / 100).toFixed(1)} 400"/></svg><div class="t"><b style="font-size:24px">${fnum(ring, 0, lang)}<small>%</small></b><span>${t(D.soh !== null ? "soh_l" : "soc_l")}</span></div></div>
    <div><div class="hv" style="font-size:clamp(34px,8vw,50px)">${t(LVL[m.worst][0])}</div>
    <div class="hs"><span class="pill"><i></i>${m.worst ? t("warnings_n", { n: m.checks.filter((x) => x.lvl > 0).length }) : t("all_ok")}</span>${D.cycles !== null ? `<span>${D.cycEst ? "≈ " : ""}${t("cycles_n", { n: fnum(D.cycles, 0, lang) })}</span>` : ""}${D.delta !== null ? `<span>Δ ${fnum(D.delta, 0, lang)} mV</span>` : ""}</div></div>`;
};

EnergyWowDialog.prototype._health = function (d, rg) {
  const m = this.m, c = m.config, lang = this.lang, D = m.D, ids = d.ids, charts = [], t = (k, v) => this._t(k, v), mxS = t("max_s"), mnS = t("min_s");
  const byT = (bs) => { const mp = new Map(); bs.forEach((b) => mp.set(Math.round(b.t / 6e4), b)); return mp; };
  const ser = (id) => (id && ids[id] ? ids[id].main : null);
  const vmin = ser(c.cell_voltage_min_entity), vmax = ser(c.cell_voltage_max_entity);
  // cell voltage delta
  let delta = null;
  if (c.cell_voltage_delta_entity && ids[c.cell_voltage_delta_entity]) delta = ids[c.cell_voltage_delta_entity].main.map((b) => [b.t, b.v, b]);
  else if (vmin && vmax) { const mx = byT(vmax); delta = vmin.map((b) => { const o = mx.get(Math.round(b.t / 6e4)); return [b.t, b.v === null || !o || o.v === null ? null : (o.v - b.v) * 1000, b]; }); }
  const dPk = delta ? delta.reduce((a, p) => (p[1] !== null && (!a || p[1] > a[1]) ? p : a), null) : null;
  // checks
  const dot = (l) => `<i style="display:inline-block;width:9px;height:9px;border-radius:50%;background:rgb(${LVL[l][1]});box-shadow:0 0 8px rgba(${LVL[l][1]},.8);margin-right:10px;flex:none"></i>`;
  const list = m.checks.map((x) => `<div style="display:flex;align-items:center;padding:7px 0;border-top:1px solid rgba(255,255,255,.07);font-size:14.5px">${dot(x.lvl)}${esc(x.txt)}</div>`).join("").replace("border-top:1px solid rgba(255,255,255,.07);", "");
  let html = this._box(t("checks"), list || `<div class="empty">${t("not_enough")}</div>`);
  // period insight
  const tmaxS = ser(c.cell_temp_max_entity) || (m.temps[0] && ids[m.temps[0].entity] ? ids[m.temps[0].entity].main : null);
  const tminS = ser(c.cell_temp_min_entity);
  const tpk = tmaxS ? peakOf(tmaxS, true) : null, tlo = (tminS || tmaxS) ? lowOf(tminS || tmaxS) : null, vlo = vmin ? lowOf(vmin) : null;
  const parts = [];
  if (dPk) parts.push(t("h_delta", { n: fnum(dPk[1], 0, lang), w: this._when(dPk[0]) }));
  if (tpk) parts.push(t("h_tmax", { t: fnum(tpk.v, 1, lang) }));
  if (tlo) parts.push(t("h_tmin", { t: fnum(tlo.v, 1, lang) }));
  if (vlo) parts.push(t("h_vlow", { v: fnum(vlo.v, 3, lang) }));
  if (parts.length) html += this._box("", `<div class="ins">${t("h_ins", { r: this._rt("rl", rg), list: parts.join(", ").replace(/, ([^,]*)$/, (x, last) => t("and_") + last) })}</div>`);
  // charts
  if (vmin || vmax) {
    const band = vmin && vmax ? (() => { const mx = byT(vmax); return vmin.map((b) => { const o = mx.get(Math.round(b.t / 6e4)); return [b.t, b.v, b.v, o ? o.v : null]; }); })() : null;
    charts.push({ sel: ".hc1", spec: { t0: d.t0, t1: d.t1, h: 220, now: true, yfmt: (v) => fnum(v, 2, lang), ticks: 4,
      min: Math.min(...[...(vmin || []), ...(vmax || [])].map((b) => b.min ?? b.v).filter((v) => v !== null)) - 0.01,
      max: Math.max(...[...(vmin || []), ...(vmax || [])].map((b) => b.max ?? b.v).filter((v) => v !== null)) + 0.01,
      series: [
        ...(band ? [{ kind: "band", pts: band, color: "#FB923C", noTip: true }] : []),
        ...(vmax ? [{ kind: "line", name: mxS, pts: vmax.map((b) => [b.t, b.v, b]), color: "#FB923C", fmt: (v) => `${fnum(v, 3, lang)} V` }] : []),
        ...(vmin ? [{ kind: "line", name: mnS, pts: vmin.map((b) => [b.t, b.v, b]), color: "#38BDF8", fmt: (v) => `${fnum(v, 3, lang)} V` }] : []),
      ] } });
    html += this._box(t("cell_v"), `<div class="chart hc1"></div>`, this._leg([["#FB923C", t("cell_high")], ["#38BDF8", t("lower")]]));
  }
  if (delta) {
    const top = Math.max(c.delta_alert * 1.2, ...delta.map((p) => p[1] ?? 0));
    charts.push({ sel: ".hc2", spec: { t0: d.t0, t1: d.t1, h: 190, now: true, min: 0, max: niceTicks(0, top, 4).hi, yfmt: (v) => fnum(v, 0, lang),
      refs: [[c.delta_warn, t("ref_warn")], [c.delta_alert, t("ref_alert")]],
      mark: dPk && dPk[1] > 0 ? { t: dPk[0], v: dPk[1], label: `${fnum(dPk[1], 0, lang)} mV` } : null,
      series: [{ kind: "area", name: "Δ", pts: delta, vstops: [[0, "rgb(74,222,128)"], [c.delta_warn, "rgb(74,222,128)"], [c.delta_alert, "rgb(250,204,21)"], [c.delta_alert * 1.5, "rgb(248,113,113)"]], fmt: (v) => `${fnum(v, 0, lang)} mV` }] } });
    html += this._box(t("imbalance"), `<div class="chart hc2"></div>`);
  }
  const tSeries = [];
  if (tmaxS && c.cell_temp_max_entity) tSeries.push({ kind: "line", name: mxS, pts: tmaxS.map((b) => [b.t, b.v, b]), color: "#FB923C", fmt: (v) => `${fnum(v, 1, lang)} °C` });
  if (tminS) tSeries.push({ kind: "line", name: mnS, pts: tminS.map((b) => [b.t, b.v, b]), color: "#38BDF8", fmt: (v) => `${fnum(v, 1, lang)} °C` });
  const tcol = ["#C084FC", "#F472B6", "#A3E635", "#FACC15"];
  m.temps.forEach((t, i) => { if (ids[t.entity]) tSeries.push({ kind: c.cell_temp_max_entity ? "dash" : "line", name: t.name, pts: ids[t.entity].main.map((b) => [b.t, b.v, b]), color: c.cell_temp_max_entity ? "rgba(255,255,255,.55)" : tcol[i % 4], fmt: (v) => `${fnum(v, 1, lang)} °C` }); });
  if (tSeries.length) {
    if (c.cell_temp_max_entity && m.temps.length) tSeries.forEach((s, i) => { if (s.kind === "dash") s.color = tcol[(i - 1) % 4]; });
    charts.push({ sel: ".hc3", spec: { t0: d.t0, t1: d.t1, h: 210, now: true, yfmt: (v) => `${fnum(v, 0, lang)}°`, refs: [[c.temp_alert, t("ref_high")], ...(tlo && tlo.v < c.cold_warn + 3 ? [[c.cold_warn, t("ref_cold")]] : [])], series: tSeries } });
    html += this._box(t("temperature"), `<div class="chart hc3"></div>`, this._leg(tSeries.map((s) => [s.color, s.name === mxS ? t("cell_hot") : s.name === mnS ? t("colder") : esc(s.name), s.kind === "dash"])));
  }
  if (c.current_entity && ids[c.current_entity]) {
    const cur = ids[c.current_entity].main.map((b) => [b.t, b.v, b]);
    charts.push({ sel: ".hc4", spec: { t0: d.t0, t1: d.t1, h: 180, now: true, base: 0, yfmt: (v) => fnum(v, 0, lang),
      series: [
        { kind: "area", pts: onlyActive(cur.map((p) => [p[0], p[1] === null ? null : Math.max(0, p[1])]), 0.3), color: "#4ADE80", noTip: true },
        { kind: "area", pts: onlyActive(cur.map((p) => [p[0], p[1] === null ? null : Math.min(0, p[1])]), 0.3), color: "#38BDF8", noTip: true },
        { kind: "none", name: "", pts: cur, fmt: (v) => `${v > 0 ? "+" : ""}${fnum(v, 1, lang)} A` },
      ] } });
    html += this._box(t("current_a"), `<div class="chart hc4"></div>`, this._leg([["#4ADE80", t("charge")], ["#38BDF8", t("discharge")]]));
  }
  if (c.soh_entity && ids[c.soh_entity] && rg.ms >= 7 * DAY) {
    charts.push({ sel: ".hc5", spec: { t0: d.t0, t1: d.t1, h: 160, yfmt: (v) => `${fnum(v, 0, lang)}%`, ticks: 3,
      series: [{ kind: "area", name: t("health_s"), pts: ids[c.soh_entity].main.map((b) => [b.t, b.v, b]), color: "#4ADE80", fmt: (v) => `${fnum(v, 1, lang)} %` }] } });
    html += this._box(t("soh_title"), `<div class="chart hc5"></div>`);
  }
  // individual cells (current)
  const cells = D.cells.filter((v) => v !== null);
  if (cells.length) {
    const avg = cells.reduce((a, b) => a + b, 0) / cells.length;
    const dev = D.cells.map((v) => (v === null ? null : (v - avg) * 1000));
    charts.push({ sel: ".hc6", bars: true, spec: { h: 170, tipOnly: true, cats: D.cells.map((v, i) => ({ i, v })),
      series: [{ v: dev.map((x) => (x !== null && x >= 0 ? x : 0)), color: "#FB923C", color2: "#EA580C", name: "", fmt: (x) => "" }, { v: dev.map((x) => (x !== null && x < 0 ? x : 0)), color: "#38BDF8", color2: "#0284C7", name: "", fmt: () => "" }],
      yfmt: (v) => `${v > 0 ? "+" : ""}${fnum(v, 0, lang)}`, yunit: "mV",
      lab: (cc) => `${cc.i + 1}`, tip: (cc) => `${t("cell_n", { i: cc.i + 1, v: fnum(cc.v, 3, lang) })} (${dev[cc.i] >= 0 ? "+" : ""}${fnum(dev[cc.i], 0, lang)} mV)` } });
    html += this._box(t("cells_vs_avg"), `<div class="chart hc6"></div><div class="empty" style="margin-top:4px">${t("avg_now", { v: fnum(avg, 3, lang) })}</div>`);
  }
  // BMS
  const bms = this._stats([
    D.ccl !== null || D.dcl !== null ? { l: t("cur_limits"), v: `${fnum(D.ccl, 0, lang)} / ${fnum(D.dcl, 0, lang)} A`, s: t("cur_limits_s") } : null,
    D.cvl !== null || D.lvl !== null ? { l: t("volt_limits"), v: `${fnum(D.lvl, 1, lang)}–${fnum(D.cvl, 1, lang)} V`, s: D.V !== null ? t("now_v", { v: fnum(D.V, 2, lang) }) : "" } : null,
    D.vmaxId || D.vminId ? { l: t("extreme_v"), v: `↑ ${esc(D.vmaxId ?? "–")}`, s: t("ext_low", { id: esc(D.vminId ?? "–") }) } : null,
    D.tmaxId || D.tminId ? { l: t("extreme_t"), v: `↑ ${esc(D.tmaxId ?? "–")}`, s: t("ext_cold", { id: esc(D.tminId ?? "–") }) } : null,
    D.modOn !== null ? { l: t("modules"), v: t("online_n", { n: fnum(D.modOn, 0, lang) }), s: t("mod_s", { a: fnum(D.modOff ?? 0, 0, lang), b: fnum((D.blkC ?? 0) + (D.blkD ?? 0), 0, lang) }), c: D.modOff > 0 ? LVL[2][1] : LVL[0][1] } : null,
    D.cap !== null ? { l: t("capacity"), v: `${fnum(D.cap, 0, lang)} ${esc(D.capU)}`, s: D.inst !== null ? t("cap_of", { i: fnum(D.inst, 0, lang), u: esc(D.capU), k: D.capKwh ? ` (≈ ${fnum(D.capKwh, 1, lang)} kWh)` : "" }) : "" } : null,
    D.chE !== null ? { l: t("e_charged"), v: `${fnum(D.chE, 0, lang)} kWh`, s: t("lifetime"), c: "74,222,128" } : null,
    D.diE !== null ? { l: t("e_discharged"), v: `${fnum(D.diE, 0, lang)} kWh`, s: D.cycEst && D.cycles !== null ? t("full_cycles", { n: fnum(D.cycles, 0, lang) }) : t("lifetime"), c: "56,189,248" } : null,
  ]);
  if (bms.includes('class="st"')) html += this._box("BMS", bms);
  if (D.alarms.length) html += this._box(t("alarms_t", { n: D.alarms.length }), `<div style="display:flex;flex-wrap:wrap;gap:6px">${D.alarms.map((a) => `<span style="font-size:12.5px;padding:4px 10px;border-radius:999px;background:rgba(${LVL[a.lvl][1]},.13);color:rgb(${LVL[a.lvl][1]})">${a.ok ? "✓" : "⚠"} ${esc(a.name.replace(/^FenchEnergy\s*/i, ""))}</span>`).join("")}</div>`);
  // summary
  const curS = c.current_entity && ids[c.current_entity] ? ids[c.current_entity].main : null;
  const iMax = curS ? peakOf(curS, true) : null, iMin = curS ? lowOf(curS) : null;
  html += this._box(t("period_summary"), this._stats([
    dPk ? { l: t("max_delta"), v: `${fnum(dPk[1], 0, lang)} mV`, s: this._tipT(dPk[0]), c: LVL[dPk[1] > c.delta_alert ? 2 : dPk[1] > c.delta_warn ? 1 : 0][1] } : null,
    vlo ? { l: t("lowest_cell"), v: `${fnum(vlo.v, 3, lang)} V`, s: this._tipT(vlo.t), c: "56,189,248" } : null,
    tpk ? { l: t("max_temp"), v: `${fnum(tpk.v, 1, lang)} °C`, s: this._tipT(tpk.t), c: tempRgb(tpk.v) } : null,
    tlo ? { l: t("min_temp"), v: `${fnum(tlo.v, 1, lang)} °C`, s: this._tipT(tlo.t), c: tempRgb(tlo.v) } : null,
    iMax && iMax.v > 0 ? { l: t("max_charge"), v: `${fnum(iMax.v, 0, lang)} A`, s: this._tipT(iMax.t), c: "74,222,128" } : null,
    iMin && iMin.v < 0 ? { l: t("max_discharge"), v: `${fnum(-iMin.v, 0, lang)} A`, s: this._tipT(iMin.t), c: "56,189,248" } : null,
    D.cycles !== null ? { l: t("cycles"), v: `${D.cycEst ? "≈ " : ""}${fnum(D.cycles, 0, lang)}`, s: D.cycEst ? t("est_cycles") : m.chem.label } : null,
  ]));
  return { html, charts };
};

/* =====================================================================
 * Energy flow: where energy comes from and goes (now and today)
 *   custom:energy-flow-wow-card
 * ===================================================================== */
const RV_SRC = [["solar"], ["bat"], ["grid"]];
const RV_DST = [["home"], ["bat"], ["grid"]];
const RV_COL = { solar: "255,183,3", bat: "56,189,248", grid: "244,114,182", home: "167,139,250", gridOut: "132,204,22" };
const RV_LINKS = [["solar", "home"], ["solar", "bat"], ["solar", "grid"], ["bat", "home"], ["bat", "grid"], ["grid", "home"], ["grid", "bat"]];
const rvDst = (k) => (k === "grid" ? "gridOut" : k);
/* Allocation: solar supplies the home first, then charges the battery, then exports. */
function rvAlloc(s, gb, gs, bc, bd, home) {
  const p = (v) => Math.max(0, v || 0);
  s = p(s); gb = p(gb); gs = p(gs); bc = p(bc); bd = p(bd);
  const s2g = Math.min(gs, s), s2b = Math.min(bc, s - s2g), s2h = p(s - s2g - s2b);
  const g2b = p(bc - s2b), b2g = p(gs - s2g), b2h = p(bd - b2g), g2h = p(gb - g2b);
  const L = { "solar>home": s2h, "solar>bat": s2b, "solar>grid": s2g, "bat>home": b2h, "bat>grid": b2g, "grid>home": g2h, "grid>bat": g2b };
  const calc = s2h + b2h + g2h;
  return { L, home: home === null || home === undefined ? calc : p(home), calc };
}

/* Price normalised to per kWh (converts per MWh and per Wh). */
const priceF = (st) => { const u = (st?.attributes?.unit_of_measurement || "").toLowerCase(); return /mwh/.test(u) ? 0.001 : /kwh/.test(u) ? 1 : /wh/.test(u) ? 1000 : 1; };
/* Locale-aware amount with a typographic minus (0,64 € · €0.64); d = decimals for EUR-like currencies, 3 for per-kWh prices. */
const fMoney = (v, lang, cur = "EUR", d = 2) => (v === null || v === undefined || isNaN(v) ? "–" : `${v < -0.004 ? "−" : ""}${WI.money(Math.abs(v), lang, cur, d - 2)}`);
const fPx = (v, lang, cur) => `${fMoney(v, lang, cur, 3)}/kWh`;
/* ISO currency of a price configuration (code or symbol), else Home Assistant's */
const curOf = (hass, p) => WI.currency(hass, { currency: p?.currency });
/* Cumulative counter -> average power per bucket (W). Resets (e.g. at midnight) are not subtracted. */
function counterToPower(pts, f, t0, step, n, end) {
  const out = [];
  for (let k = 0; k < n; k++) out.push({ v: null, d: 0, wh: 0 });
  let prev = null;
  for (const [t, raw] of pts) {
    if (raw === null) continue;
    const v = raw * f;
    if (prev && t > prev[0]) {
      let dE = v - prev[1];
      if (dE < 0) dE = v < prev[1] * 0.5 ? v : 0;
      // spread the increment across the buckets it covers
      const a = Math.max(prev[0], t0), b = Math.min(t, end), span = t - prev[0];
      for (let x = a; x < b; ) {
        const k = Math.floor((x - t0) / step);
        if (k < 0 || k >= n) break;
        const e = Math.min(b, t0 + (k + 1) * step);
        out[k].wh += (dE * (e - x)) / span; x = e;
      }
    }
    prev = [t, v];
  }
  // buckets with data: from the first point until now
  const first = pts.find((p) => p[1] !== null)?.[0] ?? end;
  return out.map((o, k) => {
    const a = t0 + k * step, b = Math.min(a + step, end), d = Math.max(0, b - Math.max(a, first));
    return { v: d > 0 ? (o.wh / d) * HR : null, d, wh: o.wh };
  });
}

/* Shared series for the flow diagram and the panel: per-bucket values for all entities. */
async function flowSeries(card, t0, t1, mode) {
  const hass = card._hass, ids = card._ids(true).filter((id) => id !== card._config.battery_soc_entity), fac = (id) => card._fac(id);
  const pw = ids.filter((id) => !card._isPrice(id)), en = (id) => card._isEnergy(id);
  if (mode === "stats") {
    const r = await hass.callWS({ type: "recorder/statistics_during_period", start_time: new Date(t0).toISOString(), end_time: new Date(t1).toISOString(), statistic_ids: ids, period: "hour", types: ["mean", "change"] });
    if (!pw.every((id) => (r?.[id] || []).length > 2)) return null;
    const h0 = Math.floor(t0 / HR) * HR, n = Math.ceil((t1 - h0) / HR), M = {};
    ids.forEach((id) => {
      const f = en(id) ? energyF(hass.states[id]) : fac(id), m = new Map();
      (r?.[id] || []).forEach((x) => { const v = num(en(id) ? x.change : x.mean), t = typeof x.start === "number" ? x.start : Date.parse(x.start); m.set(Math.floor(t / HR) * HR, v === null ? null : Math.max(en(id) ? 0 : -Infinity, v * f)); });
      M[id] = m;
    });
    const key = (i) => h0 + i * HR;
    return { n, t: (i) => key(i) + HR / 2, a: (i) => key(i), get: (id, i) => (M[id] ? M[id].get(key(i)) ?? null : null), hrs: (i) => (pw.some((id) => M[id].has(key(i))) ? 1 : 0) };
  }
  const h = await fetchHistory(hass, ids, t0, t1), step = 5 * MIN, n = Math.max(1, Math.ceil((t1 - t0) / step)), bs = {}, end = Math.min(t1, Date.now());
  ids.forEach((id) => {
    if (en(id)) { bs[id] = counterToPower(h[id], energyF(hass.states[id]), t0, step, n, end); return; }
    const f = fac(id); bs[id] = resample(h[id].map(([t, v]) => [t, v === null ? null : v * f]), t0, t0 + n * step, n, end);
  });
  return { n, t: (i) => t0 + (i + 0.5) * step, a: (i) => t0 + i * step, get: (id, i) => (bs[id] ? bs[id][i].v : null), hrs: (i) => Math.max(0, ...pw.map((id) => bs[id][i].d || 0)) / HR };
}

const RIVER_CSS = `
.riv .fg{padding:12px 14px 12px}
.riv .head{gap:10px}
.riv .seg2{margin-left:auto;display:flex;gap:2px;padding:2px;border-radius:999px;background:rgba(255,255,255,.07);flex:none}
.riv .seg2 button{all:unset;cursor:pointer;font-size:12px;font-weight:600;padding:4px 11px;border-radius:999px;color:rgba(255,255,255,.7);transition:background .2s,color .2s;-webkit-tap-highlight-color:transparent}
.riv .seg2 button.on{background:#fff;color:#0f172a}
.riv .seg2 button:focus-visible{outline:2px solid rgb(var(--rgb));outline-offset:1px}
.riv .say{font-size:13px;line-height:1.35;margin-top:7px;min-height:18px;opacity:.92}
.riv .say b{font-weight:650}
.riv .say .pc{font-weight:650}
.riv .say i{font-style:normal;opacity:.6}
.riv .stage{position:relative;flex:1;min-height:0;margin-top:6px}
.riv svg.river{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.riv .rb{transition:opacity .2s}
.riv .rd{fill:none;stroke:rgba(255,255,255,.85);stroke-linecap:round}
/* The river flows for about 3 s after each new reading, then rests (see _replay). */
.riv.go .rd{animation:rvflow var(--dur,2s) linear var(--n,1) both}
.riv .lnk.dim .rb{opacity:.18}.riv .lnk.dim .rd{opacity:.15}
.riv .lnk.hl .rb{opacity:.95}
.riv .nb{rx:3}
.riv .nl{font-size:12px;font-weight:600;fill:#fff}
.riv .nv{font-size:12px;fill:rgba(255,255,255,.7);font-variant-numeric:tabular-nums}
.riv .nh{cursor:pointer}
.riv .nh:hover .nl{text-decoration:underline}
.riv .tip2{position:absolute;pointer-events:none;transform:translate(-50%,-115%);background:rgba(16,19,27,.92);border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:5px 10px;font-size:12.5px;white-space:nowrap;opacity:0;transition:opacity .15s}
.riv .tip2.on{opacity:1}
.riv .tip2 b{font-weight:650}
.riv .seg2 button.wait{animation:rvpulse 1s ease-in-out infinite}
@keyframes rvpulse{50%{opacity:.55}}
.riv .empty2{position:absolute;inset:0;display:none;place-items:center;text-align:center;font-size:13px;opacity:.75;padding:0 20px;line-height:1.45}
.riv.isempty .empty2{display:grid}.riv.isempty svg.river{opacity:.25}
@container (max-width:330px){.riv .say{font-size:12px}}
@keyframes rvflow{to{stroke-dashoffset:-32}}
.riv .money{all:unset;box-sizing:border-box;position:relative;display:flex;align-items:center;gap:18px;margin:8px -4px 0;padding:11px 6px 2px;cursor:pointer;-webkit-tap-highlight-color:transparent;border-radius:12px;transition:background .2s}
.riv .money::before{content:"";position:absolute;left:6px;right:6px;top:0;height:1px;background:linear-gradient(90deg,transparent,rgba(255,255,255,.14) 15%,rgba(255,255,255,.14) 85%,transparent)}
.riv .money:focus-visible{outline:2px solid rgb(var(--rgb));outline-offset:2px}
.riv .mi{flex:0 1 auto;min-width:0;display:flex;align-items:center;gap:9px}
.riv .mic{width:30px;height:30px;flex:none;border-radius:10px;display:grid;place-items:center;background:rgba(var(--c),.15);color:rgb(var(--c));transition:transform .25s cubic-bezier(.2,.8,.2,1)}
.riv .mic svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
.riv .mt{display:flex;flex-direction:column;min-width:0;line-height:1.15}
.riv .mv{font-size:16px;font-weight:650;font-variant-numeric:tabular-nums;white-space:nowrap;letter-spacing:-.01em;transition:color .3s}
.riv .ml{font-size:11.5px;opacity:.6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px}
.riv .mv.pos{color:#4ADE80}.riv .mv.neg{color:#FB7185}
.riv .mv.ld{color:transparent;border-radius:6px;background:linear-gradient(90deg,rgba(255,255,255,.06),rgba(255,255,255,.14),rgba(255,255,255,.06));background-size:200% 100%;animation:sk 1.2s linear infinite;width:58px}
.riv .mgo{margin-left:auto;display:flex;align-items:center;gap:2px;font-size:12px;font-weight:600;opacity:.55;white-space:nowrap;transition:opacity .2s}
.riv .mgo svg{width:16px;height:16px;transition:transform .2s}
.riv .money:hover .mgo{opacity:.95}.riv .money:hover .mgo svg{transform:translateX(3px)}
.riv .money:hover .mic{transform:translateY(-1px) scale(1.05)}
.riv .money:active .mic{transform:scale(.94)}
@keyframes sk{from{background-position:200% 0}to{background-position:-200% 0}}
@container (max-width:520px){.riv .mgo span{display:none}.riv .money{gap:12px}.riv .mic{width:26px;height:26px;border-radius:8px}.riv .mic svg{width:15px;height:15px}.riv .mi{gap:7px}}
@container (max-width:400px){.riv .mic{display:none}.riv .mi{flex:1}.riv .mv{font-size:15px}}
@container (max-width:290px){.riv .mi:nth-of-type(3){display:none}}
:host([wow-light]) .riv .money::before{background:linear-gradient(90deg,transparent,rgba(15,23,42,.12) 15%,rgba(15,23,42,.12) 85%,transparent)}
:host([wow-light]) .riv .mv.pos{color:#15803d}:host([wow-light]) .riv .mv.neg{color:#be123c}
:host([wow-light]) .riv .mic{background:rgba(var(--c),.16);filter:saturate(1.2) brightness(.82)}
:host([wow-light]) .riv .mv.ld{background:linear-gradient(90deg,rgba(15,23,42,.05),rgba(15,23,42,.12),rgba(15,23,42,.05));background-size:200% 100%}
:host([wow-light]) .riv .seg2{background:rgba(15,23,42,.06)}
:host([wow-light]) .riv .seg2 button{color:rgba(15,23,42,.6)}
:host([wow-light]) .riv .seg2 button.on{background:#0f172a;color:#fff}
:host([wow-light]) .riv .nl{fill:#0f172a}
:host([wow-light]) .riv .nv{fill:rgba(15,23,42,.62)}
:host([wow-light]) .riv .tip2{background:#fff;color:#0f172a;border-color:rgba(15,23,42,.1);box-shadow:0 6px 18px rgba(15,23,42,.14)}
`;

class EnergyFlowWowCard extends EwcBase {
  _priceOf(c) { return flowPrice(c); }
  static getStubConfig(hass) {
    const ids = Object.keys(hass?.states || {}), f = (re) => ids.find((i) => i.startsWith("sensor.") && re.test(i));
    return { solar_entity: f(/sun|solar|pv/) || "sensor.solar_power", grid_buy_entity: f(/grid_buy|import/), grid_sell_entity: f(/grid_sell|export/), battery_charge_entity: f(/battery_charge$/), battery_discharge_entity: f(/battery_discharge$/), battery_soc_entity: f(/soc|state_of_charge/) };
  }
  setConfig(c) {
    if (!c || !(c.solar_entity || c.grid_entity || c.grid_buy_entity || c.battery_power_entity || c.battery_charge_entity)) throw new Error(T(WI.lang(this._hass, c), "err_flow"));
    const home = homePrice();
    this._config = { idle_threshold: 10, animations: true, tap_action: "history", default_view: "now", ...(home ? { ...stripPrice(c), ...home } : c) };
    this._config.animations = globalThis.__wowSettings.anim(this, c); // card > device > home > default
    this.__wowCfg = c; this.__pk = JSON.stringify(this._priceOf(c));
    this._config.entity = c.home_entity || c.solar_entity || c.grid_buy_entity || c.grid_entity;
    this._view = this._config.default_view === "today" ? "today" : "now";
    this._day = null; this._shownV = null;
    wowSharePrice(this._config);
    this._build();
    if (this._hass) this._update();
  }
  getGridOptions() { return { columns: 12, rows: 5, min_columns: 6, min_rows: 4 }; }
  getCardSize() { return 5; }
  _fetch() { this._fetchedAt = Date.now(); this._loadDay(); }
  _renderSpark() {}
  _ids(withPrice) { const c = this._config; return [c.solar_entity, c.grid_entity, c.grid_buy_entity, c.grid_sell_entity, c.battery_power_entity, c.battery_charge_entity, c.battery_discharge_entity, c.battery_soc_entity, c.home_entity, ...(withPrice ? [c.buy_price_entity, c.sell_price_entity] : [])].filter(Boolean); }
  _isPrice(id) { return id === this._config.buy_price_entity || id === this._config.sell_price_entity; }
  _isEnergy(id) { return !this._isPrice(id) && isEnergyState(this._hass?.states[id]); }
  get _tariff() { const c = this._config; return c.tariff || (c.buy_price_entity ? "sensor" : c.price_peak !== undefined ? "2.0td" : "fixed"); }
  /* The time-of-use schedule of the price in use, rebuilt only when the config changes. */
  get _tou() { const c = this._config; if (this.__touC !== c) { this.__touC = c; this.__tou = TOU.of({ ...c, tariff: this._tariff }); } return this.__tou; }
  _fac(id) { const st = this._hass?.states[id]; return this._isPrice(id) ? priceF(st) : unitFactor(st?.attributes?.unit_of_measurement); }
  /* ISO currency code: the card's `currency` (code or symbol), else Home Assistant's */
  get _cur() { return curOf(this._hass, this._config); }
  get _hasPrice() {
    const c = this._config, ok = (v) => v !== undefined && v !== null && v !== "" && !isNaN(Number(v)), tf = this._tariff;
    return tf === "sensor" ? !!c.buy_price_entity || ok(c.buy_price) : tf === "2.0td" || tf === "tou" ? TOU.ok(this._tou) : ok(c.buy_price);
  }
  /* Price per kWh for a bucket (sensor if configured, otherwise the fixed price). */
  _px(kind, get, t = Date.now()) {
    const c = this._config, e = c[`${kind}_price_entity`], f = c[`${kind}_price`], ok = (x) => x !== undefined && x !== null && x !== "" && !isNaN(Number(x));
    if (kind === "buy" && this._tou) return TOU.px(this._tou, t);
    const v = e && (kind === "sell" || this._tariff === "sensor") ? get(e) : null;
    if (v !== null && v !== undefined && !isNaN(v)) return v;
    return f !== undefined && f !== null && f !== "" && !isNaN(Number(f)) ? Number(f) : null;
  }
  _pxNow(kind) { const c = this._config, e = c[`${kind}_price_entity`]; return this._px(kind, (id) => { const v = num(this._hass?.states[id]?.state); return v === null ? null : v * this._fac(id); }); }
  /* Accumulates per bucket: energy per flow and money. */
  _accum(S, groupOf) {
    const L = {}, T = { home: 0, calc: 0, solar: 0, gb: 0, gs: 0, bc: 0, bd: 0, cost: 0, income: 0, base: 0, bat: 0, pbE: 0, psE: 0, pbMin: null, pbMax: null, pbSum: 0, pbN: 0 };
    RV_LINKS.forEach(([a, b]) => { L[`${a}>${b}`] = 0; });
    const G = new Map(), pts = [];
    let lpb = null, lps = null, cumS = 0, cumB = 0;
    for (let i = 0; i < S.n; i++) {
      const hrs = S.hrs(i);
      if (!hrs) continue;
      const g = (id) => S.get(id, i), I = this._inputs(g), A = rvAlloc(I.s, I.gb, I.gs, I.bc, I.bd, I.home);
      const tm = S.t(i);
      let pb = this._px("buy", g, tm), ps = this._px("sell", g, tm);
      if (pb === null) pb = lpb; else lpb = pb;
      if (ps === null) ps = lps; else lps = ps;
      const k = hrs / 1000, E = (w) => w * hrs;
      Object.keys(L).forEach((x) => { L[x] += E(A.L[x]); });
      T.home += E(A.home); T.calc += E(A.calc); T.solar += E(I.s); T.gb += E(I.gb); T.gs += E(I.gs); T.bc += E(I.bc); T.bd += E(I.bd);
      let cost = 0, inc = 0, base = 0, bat = 0;
      if (pb !== null) {
        cost = I.gb * k * pb; base = A.home * k * pb; bat += (A.L["bat>home"] - A.L["grid>bat"]) * k * pb;
        const pu = this._tou;
        if (pu) { if (!T.per) { T.per = {}; touKeys(pu).forEach((k) => { T.per[k] = { wh: 0, cost: 0, home: 0 }; }); } const o = T.per[touKey(pu, tm)]; o.wh += E(I.gb); o.cost += cost; o.home += E(A.home); }
        T.pbE += I.gb * k * pb; T.pbSum += pb; T.pbN++; T.pbMin = T.pbMin === null ? pb : Math.min(T.pbMin, pb); T.pbMax = T.pbMax === null ? pb : Math.max(T.pbMax, pb);
      }
      if (ps !== null) { inc = I.gs * k * ps; bat += (A.L["bat>grid"] - A.L["solar>bat"]) * k * ps; }
      T.cost += cost; T.income += inc; T.base += base; T.bat += bat;
      cumS += base - cost + inc; cumB += inc - cost;
      pts.push({ t: S.t(i), a: S.a(i), s: I.s, home: A.home, pb, cumS, cumB, cumBat: T.bat });
      if (groupOf) {
        const key = groupOf(S.a(i));
        let o = G.get(key);
        if (!o) { o = { a: key, fs: 0, fb: 0, fg: 0, sold: 0, cost: 0, inc: 0, save: 0, bat: 0 }; G.set(key, o); }
        o.fs += E(A.L["solar>home"]); o.fb += E(A.L["bat>home"]); o.fg += E(A.L["grid>home"]); o.sold += E(I.gs);
        o.cost += cost; o.inc += inc; o.save += base - cost + inc; o.bat += bat;
      }
    }
    T.save = T.base - T.cost + T.income; T.balance = T.income - T.cost;
    return { L, home: T.home, calc: T.calc, T, groups: [...G.values()], pts, hasBuy: T.pbN > 0, hasSell: lps !== null };
  }
  _all() { return this._ids(); }
  set hass(h) {
    globalThis.__wowSettings.hass(h);
    const old = this._hass;
    this._hass = h;
    const rb = !this._card || this._bl !== this._tl;
    if (rb) this._build();
    if (!old || rb || this._ids().some((id) => old.states[id] !== h.states[id])) { this._update(); this._replay(); }
    if (!this._fetchedAt && this.isConnected) this._fetch();
    if (this._dlg) { if (this._proxy) this._proxy._hass = h; this._dlg.refresh(); }
  }
  get _has() { const c = this._config; return { solar: !!c.solar_entity, bat: !!(c.battery_power_entity || c.battery_charge_entity || c.battery_discharge_entity), grid: !!(c.grid_entity || c.grid_buy_entity || c.grid_sell_entity) }; }
  _w(id) {
    const st = id && this._hass?.states[id], v = num(st?.state);
    if (v === null) return null;
    if (!isEnergyState(st)) return v * unitFactor(st.attributes?.unit_of_measurement);
    // energy counter: power = rate of increase
    const R = (this._er = this._er || {}), now = Date.now(), E = v * energyF(st), t = Date.parse(st.last_updated || st.last_changed) || now, r = R[id];
    if (!r) { R[id] = { t, E, w: this._day?.lastW?.[id] ?? 0 }; return R[id].w; }
    if (E !== r.E && t > r.t) { const dE = E - r.E; r.w = dE > 0 ? (dE / (t - r.t)) * HR : r.w; r.t = t; r.E = E; }
    if (now - r.t > 15 * MIN) r.w = 0;
    return r.w;
  }
  /* Signed values for each input, in W. */
  _inputs(get) {
    const c = this._config, pos = (v) => Math.max(0, v ?? 0);
    const s = pos(get(c.solar_entity));
    let gb, gs, bc, bd;
    if (c.grid_entity) { const g = (get(c.grid_entity) ?? 0) * (c.grid_invert ? -1 : 1); gb = pos(g); gs = pos(-g); } else { gb = pos(get(c.grid_buy_entity)); gs = pos(get(c.grid_sell_entity)); }
    if (c.battery_power_entity) { const b = (get(c.battery_power_entity) ?? 0) * (c.battery_power_invert ? -1 : 1); bc = pos(b); bd = pos(-b); } else { bc = pos(get(c.battery_charge_entity)); bd = pos(get(c.battery_discharge_entity)); }
    return { s, gb, gs, bc, bd, home: c.home_entity ? get(c.home_entity) : null };
  }
  _nowFlows() { const I = this._inputs((id) => this._w(id)); return rvAlloc(I.s, I.gb, I.gs, I.bc, I.bd, I.home); }

  async _loadDay() {
    if (!this._hass || this._dayLoading) return;
    if (this._day && Date.now() - this._day.at < 5 * MIN) return;
    this._dayLoading = true;
    const hoyB = this._view === "today" ? this._el.segs.find((x) => x.dataset.v === "today") : null;
    hoyB?.classList.add("wait"); hoyB?.setAttribute("aria-busy", "true");
    try {
      const now = Date.now(), S = await flowSeries(this, startOfDay(now), now, "hist");
      const lastW = {};
      this._ids().forEach((id) => { if (this._isEnergy(id)) { for (let i = S.n - 1; i >= Math.max(0, S.n - 4); i--) { const v = S.get(id, i); if (v !== null) { lastW[id] = v; break; } } } });
      this._day = { ...this._accum(S), lastW, at: Date.now() };
      if (this._day.hasBuy) wowShareDay(this._day.T);
    } catch (e) { console.warn("energy-flow-wow-card: history not available", e); this._day = this._day || null; }
    this._dayLoading = false;
    hoyB?.classList.remove("wait"); hoyB?.removeAttribute("aria-busy");
    this._money();
    if (this._view === "today") this._update();
  }

  _build() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    const c = this._config || {}, u = this._uid, has = this._has, t = (k) => this._t(k);
    this._bl = this._tl;
    const grads = RV_LINKS.map(([a, b]) => `<linearGradient id="rg${u}${a}${b}" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="rgb(${RV_COL[a]})"/><stop offset="1" stop-color="rgb(${RV_COL[rvDst(b)]})"/></linearGradient>`).join("");
    const links = RV_LINKS.filter(([a, b]) => has[a] && (b === "home" || has[b])).map(([a, b]) => `<g class="lnk" data-k="${a}>${b}"><path class="rb" fill="url(#rg${u}${a}${b})"/><path class="rd"/></g>`).join("");
    const node = (side, k) => `<g class="nd" data-side="${side}" data-k="${k}"><rect class="nb" width="6" fill="rgb(${RV_COL[side === "d" ? rvDst(k) : k]})"/><g class="nh" data-n="${k === "bat" ? "battery" : k}" tabindex="0" role="button"><text class="nl"></text><text class="nv"></text></g></g>`;
    const names = { solar: c.solar_name || t("s_solar"), bat: c.battery_name || t("s_bat"), grid: c.grid_name || t("s_grid"), home: c.home_name || t("s_home") };
    const nodes = RV_SRC.filter(([k]) => has[k]).map(([k]) => node("s", k)).join("") + RV_DST.filter(([k]) => k === "home" || has[k]).map(([k]) => node("d", k)).join("");
    this.shadowRoot.innerHTML = `<style>${TILE_CSS}${RIVER_CSS}</style>
<ha-card class="riv">
  <div class="bg"></div><div class="glow"></div>
  <div class="fg">
    <div class="head"><div class="badge">${icoSvg("generic")}</div><div class="name"></div>
      <div class="seg2" role="tablist"><button data-v="now" role="tab">${t("now_c")}</button><button data-v="today" role="tab">${t("today")}</button></div></div>
    <div class="say"></div>
    <div class="stage"><svg class="river"><defs>${grads}</defs><g class="links">${links}</g><g class="nodes">${nodes}</g></svg>
      <div class="tip2"></div>
      <div class="empty2">${t("calm")}</div></div>
    <span id="money-desc" hidden>${t("see_stats")}</span><button class="money" aria-describedby="money-desc">
      ${[0, 1, 2].map(() => `<div class="mi"><div class="mic"></div><div class="mt"><span class="mv ld">·</span><span class="ml"></span></div></div>`).join("")}
      <div class="mgo"><span>${t("see_detail")}</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg></div>
    </button>
  </div>
</ha-card>`;
    const $ = (s) => this.shadowRoot.querySelector(s);
    this._card = $("ha-card");
    this._names = names;
    this._el = { name: $(".name"), say: $(".say"), stage: $(".stage"), svg: $("svg.river"), tip: $(".tip2"), segs: [...this.shadowRoot.querySelectorAll(".seg2 button")],
      links: [...this.shadowRoot.querySelectorAll(".lnk")], nodes: [...this.shadowRoot.querySelectorAll(".nd")] };
    this._card.style.setProperty("--rgb", RV_COL.solar);
    this._el.segs.forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); this._setView(b.dataset.v); }));
    this.shadowRoot.querySelectorAll(".nh").forEach((n) => {
      const go = (e) => { e.stopPropagation(); this._openNode(n.dataset.n, n); };
      n.addEventListener("click", go);
      n.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(e); } });
    });
    // tapping or hovering a flow shows its explanation
    this._el.links.forEach((g) => {
      const show = (e) => this._tipFor(g, e);
      g.addEventListener("pointerenter", show); g.addEventListener("pointermove", show); g.addEventListener("pointerdown", show);
      g.addEventListener("pointerleave", () => this._tipOff());
    });
    this._el.money = $(".money"); this._el.mi = [...this.shadowRoot.querySelectorAll(".money .mi")];
    this._card.addEventListener("click", (e) => {
      if (e.target.closest(".lnk")) return;
      if (e.target.closest(".money") && showCost(this._config) && !this._hasPrice) { globalThis.__wowSettings.open(this._hass, "price"); return; }
      const was = this._el.tip.classList.contains("on");
      this._tipOff();
      if (!was && !e.target.closest(".seg2,.nh")) this._openPanel();
    });
    this._money();
    this._watch(this._el.stage, () => this._draw(this._shownV || this._target()));
    this._markSeg();
  }
  _markSeg() { this._el.segs.forEach((b) => { const on = b.dataset.v === this._view; b.classList.toggle("on", on); b.setAttribute("aria-selected", on); }); }
  _setView(v) {
    if (v === this._view) return;
    this._view = v; this._markSeg(); this._tipOff();
    if (v === "today") this._loadDay();
    this._update();
  }
  _target() {
    if (this._view === "today" && this._day) return { ...this._day, unit: "e" };
    const F = this._nowFlows();
    return { ...F, unit: "p" };
  }

  _update() {
    if (!this._hass || !this._card) return;
    const c = this._config;
    this._el.name.textContent = c.name ?? this._t("energy_name");
    const T = this._target();
    this._say(T);
    // smooth transition between values (now -> today, or new readings)
    const from = this._shownV;
    cancelAnimationFrame(this._twR);
    const unitChanged = from && from.unit !== T.unit;
    if (!from || c.animations === false) { this._shownV = T; this._draw(T); return; }
    const t0 = performance.now(), dur = unitChanged ? 650 : 400;
    const tot = (X) => Math.max(1e-6, Object.values(X.L).reduce((a, b) => a + b, 0));
    const sumF = tot(from), sumT = tot(T);
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      // when the unit changes, interpolate proportions rather than values
      const mix = (a, b) => (unitChanged ? ((a / sumF) * (1 - e) + (b / sumT) * e) * sumT : a + (b - a) * e);
      const L = {}; Object.keys(T.L).forEach((x) => { L[x] = mix(from.L[x] || 0, T.L[x] || 0); });
      const V = { L, home: mix(from.home, T.home), calc: mix(from.calc, T.calc), unit: T.unit };
      this._draw(V, unitChanged || k >= 1 ? T : V);
      if (k < 1) this._twR = requestAnimationFrame(step); else this._shownV = T;
    };
    this._shownV = T;
    this._twR = requestAnimationFrame(step);
  }

  _fmtV(v, unit) { const lang = this._lang; return unit === "e" ? fE(v, lang) : fPs(v, lang); }

  _say(T) {
    const lang = this._lang, thr = Number(this._config.idle_threshold), L = T.L, f = (v) => `<b>${this._fmtV(v, T.unit)}</b>`, t = (k, v) => this._t(k, v);
    const fromSrc = { solar: L["solar>home"], bat: L["bat>home"], grid: L["grid>home"] };
    const home = Object.values(fromSrc).reduce((a, b) => a + b, 0);
    const sell = L["solar>grid"] + L["bat>grid"], charge = L["solar>bat"] + L["grid>bat"];
    const empty = home <= thr && sell <= thr && charge <= thr && T.unit === "p";
    this._card.classList.toggle("isempty", empty);
    if (empty) { this._el.say.textContent = t("no_flow"); return; }
    const parts = Object.entries(fromSrc).filter(([, v]) => v > 0.01 * Math.max(home, 1)).sort((a, b) => b[1] - a[1])
      .map(([k, v]) => `<span class="pc" style="color:rgb(${RV_COL[k]})">${Math.round((v / Math.max(home, 1e-6)) * 100)} %</span> ${t(`w_${k}`)}`);
    let s = t(T.unit === "e" ? "say_today" : "say_now", { e: f(home) });
    if (parts.length) s += ` <i>·</i> ${parts.join(", ")}`;
    const extra = [];
    if (sell > thr * (T.unit === "e" ? 0 : 1) && sell > 0.5) extra.push(t(T.unit === "e" ? "sold_e" : "selling_e", { e: f(sell) }));
    if (charge > thr * (T.unit === "e" ? 0 : 1) && charge > 0.5) extra.push(t(T.unit === "e" ? "charged_e" : "charging_e", { e: f(charge) }));
    if (extra.length) s += ` <i>·</i> ${extra.join(", ")}`;
    const tf = this._tariff, pn = T.unit === "p" && showCost(this._config) && this._hasPrice && tf !== "fixed" ? this._pxNow("buy") : null;
    if (pn !== null) {
      const px = `<b>${fPx(pn, lang, this._cur)}</b>`;
      if (this._tou) { const per = touKey(this._tou, Date.now()); s += ` <i>·</i> ${t("say_period", { p: `<span class="pc" style="color:rgb(${TD_COL[per]})">${touName(this._tou, per, t)}</span>`, px })}`; }
      else s += ` <i>·</i> ${t("say_price", { px })}`;
    }
    if (T.unit === "e" && home > 1) {
      const self = ((fromSrc.solar + fromSrc.bat) / home) * 100;
      s += ` <i>·</i> ${t("say_self", { n: `<span class="pc" style="color:rgb(${RV_COL.solar})">${fnum(self, 0, lang)} %</span>` })}`;
    }
    this._el.say.innerHTML = s;
    this._card.style.setProperty("--k", (0.18 + 0.35 * clamp((fromSrc.solar + L["solar>bat"] + L["solar>grid"]) / Math.max(1, home + sell + charge), 0, 1)).toFixed(2));
  }

  /* Draws nodes and flows for values V. */
  _draw(V, LBL) {
    if (!V || !this._el) return;
    LBL = LBL || V;
    const st = this._el.stage, W = st.clientWidth, H = st.clientHeight;
    if (W < 60 || H < 40) return;
    const svg = this._el.svg, has = this._has, thr = Number(this._config.idle_threshold);
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const narrow = W < 260, wide = W >= 480, lab = narrow ? 56 : wide ? 96 : 70, bw = 6, x0 = lab, x1 = W - lab - bw, gap = 12;
    const src = RV_SRC.filter(([k]) => has[k]).map(([k]) => k), dst = RV_DST.filter(([k]) => k === "home" || has[k]).map(([k]) => k);
    const L = V.L, live = (a, b) => (L[`${a}>${b}`] || 0);
    const tot = (side, k) => (side === "s" ? dst.reduce((s, b) => s + live(k, b), 0) : src.reduce((s, a) => s + live(a, k), 0));
    const sT = src.map((k) => tot("s", k)), dT = dst.map((k) => tot("d", k));
    const sum = Math.max(sT.reduce((a, b) => a + b, 0), dT.reduce((a, b) => a + b, 0), 1e-6);
    const minH = 3, avail = (side) => H - gap * ((side === "s" ? src.length : dst.length) - 1) - minH * (side === "s" ? src.length : dst.length);
    const sc = Math.max(0, Math.min(avail("s"), avail("d"))) / sum;
    const layout = (keys, totals, side) => {
      const hs = totals.map((t) => minH + t * sc), used = hs.reduce((a, b) => a + b, 0) + gap * (keys.length - 1);
      let y = (H - used) / 2; const out = {};
      keys.forEach((k, i) => { out[k] = { y, h: hs[i], t: totals[i], off: 0 }; y += hs[i] + gap; });
      return out;
    };
    const S = layout(src, sT, "s"), D = layout(dst, dT, "d");
    // labels: per-node totals and non-overlapping positions
    const LL = LBL.L, lv = (a, b) => (LL[`${a}>${b}`] || 0);
    const lbT = (side, k) => (side === "s" ? dst.reduce((s, b) => s + lv(k, b), 0) : src.reduce((s, a) => s + lv(a, k), 0));
    const zero = (side, k) => lbT(side, k) <= (LBL.unit === "e" ? 1 : thr);
    const spread = (keys, M, side) => {
      const hgt = (k) => (narrow || zero(side, k) ? 16 : 32), ys = keys.map((k) => M[k].y + M[k].h / 2);
      for (let i = 1; i < ys.length; i++) { const need = (hgt(keys[i - 1]) + hgt(keys[i])) / 2; if (ys[i] - ys[i - 1] < need) ys[i] = ys[i - 1] + need; }
      const need = 24;
      const over = ys.length ? ys[ys.length - 1] - (H - 12) : 0;
      if (over > 0) { for (let i = ys.length - 1; i >= 0; i--) { ys[i] -= over; if (i && ys[i] - ys[i - 1] >= need) break; } for (let i = ys.length - 2; i >= 0; i--) if (ys[i + 1] - ys[i] < need) ys[i] = ys[i + 1] - need; }
      keys.forEach((k, i) => { M[k].ly = Math.max(10, ys[i]); });
    };
    spread(src, S, "s"); spread(dst, D, "d");
    // nodes
    this._el.nodes.forEach((g) => {
      const side = g.dataset.side, k = g.dataset.k, N = side === "s" ? S[k] : D[k];
      if (!N) return;
      const r = g.querySelector(".nb"), x = side === "s" ? x0 : x1;
      r.setAttribute("x", x); r.setAttribute("y", f1(N.y)); r.setAttribute("height", f1(N.h));
      r.style.opacity = N.t > thr * (V.unit === "e" ? 0.01 : 1) ? "1" : ".35";
      const cy = N.ly, tx = side === "s" ? x - 8 : x + bw + 8, anchor = side === "s" ? "end" : "start";
      const nl = g.querySelector(".nl"), nv = g.querySelector(".nv");
      let name = this._names[k];
      if (k === "bat" && wide && this._config.battery_soc_entity) { const soc = num(this._hass?.states[this._config.battery_soc_entity]?.state); if (soc !== null) name += ` ${fnum(soc, 0, this._lang)} %`; }
      const z = zero(side, k);
      nl.textContent = name; nv.textContent = z || narrow ? "" : this._fmtV(lbT(side, k), LBL.unit);
      g.querySelector(".nh").style.opacity = z ? ".45" : "1";
      const two = !narrow && !z;
      [nl, nv].forEach((t) => { t.setAttribute("x", f1(tx)); t.setAttribute("text-anchor", anchor); });
      nl.setAttribute("y", f1(two ? cy - 4 : cy + 4)); nv.setAttribute("y", f1(cy + 12));
    });
    // flows, stacked in the order of the opposite side to avoid crossings
    const xm = (x0 + bw + x1) / 2;
    this._el.links.forEach((g) => {
      const [a, b] = g.dataset.k.split(">"), v = live(a, b), A = S[a], B = D[b];
      const rb = g.querySelector(".rb"), rd = g.querySelector(".rd");
      if (!A || !B || v <= 0) { g.style.display = "none"; return; }
      g.style.display = "";
      const h = v * sc;
      const ia = dst.indexOf(b), ib = src.indexOf(a);
      // position within the source node: sum of preceding flows (ordered by destination)
      const offA = dst.slice(0, ia).reduce((s, x) => s + live(a, x) * sc, 0), offB = src.slice(0, ib).reduce((s, x) => s + live(x, b) * sc, 0);
      const ya = A.y + (A.h - A.t * sc) / 2 + offA, yb = B.y + (B.h - B.t * sc) / 2 + offB;
      const xa = x0 + bw, xb = x1;
      rb.setAttribute("d", `M${f1(xa)} ${f1(ya)} C${f1(xm)} ${f1(ya)},${f1(xm)} ${f1(yb)},${f1(xb)} ${f1(yb)} L${f1(xb)} ${f1(yb + h)} C${f1(xm)} ${f1(yb + h)},${f1(xm)} ${f1(ya + h)},${f1(xa)} ${f1(ya + h)}Z`);
      rb.setAttribute("opacity", ".55");
      const ca = ya + h / 2, cb = yb + h / 2;
      rd.setAttribute("d", `M${f1(xa)} ${f1(ca)} C${f1(xm)} ${f1(ca)},${f1(xm)} ${f1(cb)},${f1(xb)} ${f1(cb)}`);
      const w = clamp(h * 0.38, 1.4, 3.2);
      rd.setAttribute("stroke-width", f1(w));
      rd.setAttribute("stroke-dasharray", `0.1 ${f1(Math.max(9, 16 - h * 0.1))}`);
      // speed scales with power (constant, slow pace in the "today" view)
      const fr = V.unit === "e" ? 0.35 : clamp(Math.sqrt(v / 6000), 0.08, 1);
      const dur = 3.2 - 2.4 * fr;
      rd.style.setProperty("--dur", `${dur.toFixed(2)}s`);
      rd.style.setProperty("--n", String(Math.max(1, Math.floor(3 / dur))));
      rd.style.display = this._config.animations === false ? "none" : "";
      g.__info = { a, b, v, unit: V.unit };
    });
  }

  _tipFor(g, e) {
    const I = g.__info;
    if (!I) return;
    const tip = this._el.tip, r = this._el.stage.getBoundingClientRect();
    const fromT = Object.entries(this._shownV?.L || {}).filter(([k]) => k.startsWith(`${I.a}>`)).reduce((s, [, v]) => s + v, 0);
    const pct = fromT > 0 ? Math.round((I.v / fromT) * 100) : 0;
    const nm = (k) => esc(k === "bat" ? this._t("s_bat") : this._names[k]);
    tip.innerHTML = `${nm(I.a)} → ${nm(I.b)} · <b>${this._fmtV(I.v, I.unit)}</b>${pct && pct < 100 ? ` (${this._t(`tip_${I.a}`, { n: pct })})` : ""}`;
    tip.style.left = `${clamp(e.clientX - r.left, 80, r.width - 80)}px`;
    tip.style.top = `${Math.max(36, e.clientY - r.top)}px`;
    tip.classList.add("on");
    this._el.links.forEach((x) => { x.classList.toggle("dim", x !== g); x.classList.toggle("hl", x === g); });
    clearTimeout(this._tipT);
    if (e.pointerType !== "mouse") this._tipT = setTimeout(() => this._tipOff(), 2200);
  }
  _tipOff() { this._el?.tip.classList.remove("on"); this._el?.links.forEach((x) => { x.classList.remove("dim"); x.classList.remove("hl"); }); }

  _openPanel() {
    if ((this._config.tap_action || "history") === "none" || this._dlg) return;
    this._proxy = null;
    this._onTap();
  }
  _model() {
    const c = this._config;
    return { type: "flow", card: this, hass: this._hass, config: c, lang: this._lang, tl: this._tl, entity: c.home_entity || c.grid_buy_entity || c.grid_entity || c.solar_entity,
      name: c.name ?? this._t("energy_name"), rgb: RV_COL.solar, c1: "#FFB703", c2: "#A78BFA", ids: this._ids(), fac: {} };
  }
  /* Bottom strip: today's money (or energy when no price is configured). */
  _money() {
    const el = this._el?.mi;
    if (!el) return;
    const lang = this._lang, D = this._day, cur = this._cur, money = showCost(this._config) && this._hasPrice && (!D || D.hasBuy);
    const IC = {
      bal: '<path d="M7 7h11l-3-3M17 17H6l3 3"/>', bat: '<rect x="4" y="7" width="14" height="10" rx="2.5"/><path d="M21 10.5v3M9.5 12l1.5 1.5 3-3"/>',
      save: '<path d="M12 21c-4.4-2.2-7-5.6-7-9.6V5.5L12 3l7 2.5v5.9c0 4-2.6 7.4-7 9.6z"/><path d="M9 12l2 2 4-4"/>',
      buy: '<path d="M12 4v12M7 11l5 5 5-5M5 20h14"/>', sell: '<path d="M12 20V8M7 13l5-5 5 5M5 4h14"/>', self: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    };
    const spec = money
      ? [["bal_today", "bal", "167,139,250"], ["bat_saving", "bat", RV_COL.bat], ["total_saving", "save", "74,222,128"]]
      : [["bought_today", "buy", RV_COL.grid], ["sold_today", "sell", RV_COL.gridOut], ["self_suff", "self", RV_COL.solar]];
    el.forEach((m, i) => {
      const [l, ic, col] = spec[i], icn = m.querySelector(".mic");
      if (icn.dataset.ic !== ic) { icn.dataset.ic = ic; icn.innerHTML = `<svg viewBox="0 0 24 24">${IC[ic]}</svg>`; }
      icn.style.setProperty("--c", col);
      m.querySelector(".ml").textContent = this._t(l);
    });
    const set = (i, v, cls = "") => { const x = el[i].querySelector(".mv"); x.textContent = v; x.className = `mv ${cls}`; };
    if (!D) { el.forEach((m) => { m.querySelector(".mv").className = "mv ld"; }); return; }
    const T = D.T, sg = (v) => (v > 0.005 ? "pos" : v < -0.005 ? "neg" : "");
    if (money) {
      set(0, `${T.balance > 0.004 ? "+" : ""}${fMoney(T.balance, lang, cur)}`, sg(T.balance));
      set(1, fMoney(T.bat, lang, cur), sg(T.bat));
      set(2, fMoney(T.save, lang, cur), sg(T.save));
      this._el.money.title = this._t("money_title", { c: fMoney(T.cost, lang, cur), i: fMoney(T.income, lang, cur) });
    } else {
      set(0, fE(T.gb, lang)); set(1, fE(T.gs, lang));
      const self = T.home > 1 ? ((D.L["solar>home"] + D.L["bat>home"]) / T.home) * 100 : null;
      set(2, self === null ? "–" : `${fnum(self, 0, lang)} %`);
      this._el.money.title = this._t(this._hasPrice ? "tap_money" : "add_price");
    }
    // Without a price the strip invites to set it, and opens the settings there.
    const ask = showCost(this._config) && !this._hasPrice, go = this._el.money.querySelector(".mgo span");
    go.textContent = this._t(ask ? "set_price" : "see_detail");
    this.shadowRoot.getElementById("money-desc").textContent = this._t(ask ? "add_price" : "see_stats");
  }

  /* Tapping a label opens that entity's history in the same dialog. */
  _openNode(k, nodeEl) {
    if (this._config.tap_action === "none" || this._dlg) return;
    const c = this._config;
    let proxy;
    if (k === "battery" && c.battery_soc_entity) {
      proxy = document.createElement("battery-wow-card");
      const pc = { entity: c.battery_soc_entity, name: c.battery_name || this._t("s_bat"), capacity_kwh: c.capacity_kwh, reserve: c.reserve, theme: c.theme, language: c.language };
      if (c.battery_power_entity) { pc.power_entity = c.battery_power_entity; pc.power_invert = c.battery_power_invert; } else { pc.charge_entity = c.battery_charge_entity; pc.discharge_entity = c.battery_discharge_entity; }
      proxy.setConfig(pc);
    } else {
      const ent = { solar: c.solar_entity, grid: c.grid_buy_entity || c.grid_entity, home: c.home_entity, battery: c.battery_discharge_entity || c.battery_power_entity }[k];
      if (!ent) return;
      proxy = document.createElement("energy-wow-card");
      proxy.setConfig({ entity: ent, name: { solar: c.solar_name, grid: c.grid_name, home: c.home_name, battery: c.battery_name }[k] || this._t(`s_${k === "battery" ? "bat" : k}`), kind: { solar: "solar", grid: "grid_buy", home: "consumption", battery: "discharge" }[k], theme: c.theme, language: c.language });
    }
    proxy._hass = this._hass;
    wowApply(proxy, this._hass, proxy._config);
    proxy._card.getBoundingClientRect = () => nodeEl.getBoundingClientRect();
    proxy.dispatchEvent = (e) => this.dispatchEvent(e);
    const d = document.createElement("energy-wow-dialog");
    this._dlg = d; proxy._dlg = d;
    d.addEventListener("ewc-closed", () => { this._dlg = null; proxy._dlg = null; this._proxy = null; this._pause(); });
    document.body.appendChild(d);
    this._pause();
    d.open(proxy, nodeEl.getBoundingClientRect());
    this._proxy = proxy;
  }
}


/* =====================================================================
 * Visual editors (ha-form)
 * ===================================================================== */
const S_ENT = (extra = {}) => ({ entity: { domain: "sensor", ...extra } });
const S_NUM = (min, max, step = 1, unit) => ({ number: { min, max, step, mode: "box", ...(unit ? { unit_of_measurement: unit } : {}) } });
const S_SEL = (opts) => ({ select: { mode: "dropdown", options: opts.map(([value, label]) => ({ value, label })) } });
const S_BOOL = { boolean: {} };
const S_TXT = { text: {} };
/* Option lists and sections in the editor's language (lg) */
const RANGE_OPTS = (lg) => ["6h", "24h", "7d", "30d"].map((k) => [k, T(lg, `rg_${k}`)]);
const THEME_OPTS = (lg) => [["auto", T(lg, "o_auto_theme")], ["light", T(lg, "o_light")], ["dark", T(lg, "o_dark")]];
const TAP_OPTS = (lg) => [["history", T(lg, "o_history")], ["more-info", T(lg, "o_more_info")], ["none", T(lg, "o_none")]];
const LANG_SEL = (lg) => ({ name: "language", selector: S_SEL([["auto", T(lg, "o_auto_lang")], ...["en", "es", "ca"].map((l) => [l, WI.NAMES[l]])]) });
const ADV = (lg, extra = []) => ({ type: "expandable", name: "", flatten: true, title: T(lg, "advanced"), schema: [
  ...extra,
  { name: "default_range", selector: S_SEL(RANGE_OPTS(lg)) },
  { name: "tap_action", selector: S_SEL(TAP_OPTS(lg)) },
  { name: "theme", selector: S_SEL(THEME_OPTS(lg)) },
  LANG_SEL(lg),
  { name: "animations", selector: globalThis.__wowSettings.animSel(lg) },
] });
const EXP = (title, schema) => ({ type: "expandable", name: "", flatten: true, title, schema });
const KIND_KEYS = ["solar", "consumption", "charge", "discharge", "grid_buy", "grid_sell", "generic"];

const SCHEMAS = (lg) => ({
  "energy-wow-card": [
    { name: "entity", required: true, selector: S_ENT() },
    { name: "name", selector: S_TXT },
    { name: "kind", selector: S_SEL(KIND_KEYS.map((k) => [k, T(lg, `o_kind_${k}`)])) },
    { name: "energy_entity", selector: S_ENT() },
    "__PRICE_TILE__",
    ADV(lg, [{ name: "color", selector: S_TXT }, { name: "invert", selector: S_BOOL }, { name: "idle_threshold", selector: S_NUM(0, 1000) }, { name: "max", selector: S_NUM(0, 50000, 100) }, { name: "hours_to_show", selector: S_NUM(1, 72) }]),
  ],
  "battery-wow-card": [
    { name: "entity", required: true, selector: S_ENT() },
    { name: "name", selector: S_TXT },
    { name: "power_entity", selector: S_ENT() },
    { name: "power_invert", selector: S_BOOL },
    { name: "charge_entity", selector: S_ENT() },
    { name: "discharge_entity", selector: S_ENT() },
    { name: "capacity_kwh", selector: S_NUM(0, 200, 0.1, "kWh") },
    { name: "reserve", selector: S_NUM(0, 50, 1, "%") },
    { name: "show_cost", selector: S_BOOL },
    ADV(lg, [{ name: "idle_threshold", selector: S_NUM(0, 1000) }, { name: "hours_to_show", selector: S_NUM(1, 72) }, { name: "decimals", selector: S_BOOL }]),
  ],
  "battery-health-wow-card": [
    { name: "name", selector: S_TXT },
    { name: "layout", selector: S_SEL(HEALTH_LAYOUTS(lg)) },
    WOW_DEV_SCHEMA(HEALTH_LAYOUTS(lg), lg),
    { name: "compact_value", selector: S_SEL([["soh", T(lg, "l_soh_entity")], ["delta", T(lg, "l_cell_voltage_delta_entity")], ["temp", T(lg, "temperature")], ["soc", T(lg, "o_soc")]]) },
    { name: "chemistry", selector: S_SEL([["lfp", "LiFePO₄"], ["nmc", "NMC"]]) },
    { name: "soh_entity", selector: S_ENT() },
    { name: "soc_entity", selector: S_ENT() },
    EXP(T(lg, "cells"), [
      { name: "cell_voltage_min_entity", selector: S_ENT() }, { name: "cell_voltage_max_entity", selector: S_ENT() }, { name: "cell_voltage_delta_entity", selector: S_ENT() },
      { name: "cell_voltage_min_id_entity", selector: S_ENT() }, { name: "cell_voltage_max_id_entity", selector: S_ENT() },
    ]),
    EXP(T(lg, "temperature"), [
      { name: "cell_temp_min_entity", selector: S_ENT() }, { name: "cell_temp_max_entity", selector: S_ENT() },
      { name: "cell_temp_min_id_entity", selector: S_ENT() }, { name: "cell_temp_max_id_entity", selector: S_ENT() },
      { name: "temp_entities", selector: S_ENT({ multiple: true }) },
    ]),
    EXP(T(lg, "sec_pack"), [
      { name: "voltage_entity", selector: S_ENT() }, { name: "current_entity", selector: S_ENT() },
      { name: "capacity_entity", selector: S_ENT() }, { name: "installed_capacity_entity", selector: S_ENT() }, { name: "nominal_voltage", selector: S_NUM(0, 1000, 0.1, "V") },
      { name: "charged_energy_entity", selector: S_ENT() }, { name: "discharged_energy_entity", selector: S_ENT() }, { name: "cycles_entity", selector: S_ENT() },
    ]),
    EXP("BMS", [
      { name: "charge_current_limit_entity", selector: S_ENT() }, { name: "discharge_current_limit_entity", selector: S_ENT() },
      { name: "charge_voltage_limit_entity", selector: S_ENT() }, { name: "low_voltage_limit_entity", selector: S_ENT() },
      { name: "modules_online_entity", selector: S_ENT() }, { name: "modules_offline_entity", selector: S_ENT() },
      { name: "modules_blocking_charge_entity", selector: S_ENT() }, { name: "modules_blocking_discharge_entity", selector: S_ENT() },
      { name: "alarm_entities", selector: { entity: { multiple: true } } },
    ]),
    EXP(T(lg, "sec_thresholds"), [
      { type: "grid", name: "", flatten: true, schema: [
        { name: "delta_warn", selector: S_NUM(1, 500) }, { name: "delta_alert", selector: S_NUM(1, 500) },
        { name: "temp_warn", selector: S_NUM(0, 80) }, { name: "temp_alert", selector: S_NUM(0, 80) },
        { name: "cold_warn", selector: S_NUM(-30, 30) }, { name: "cold_alert", selector: S_NUM(-30, 30) },
        { name: "soh_warn", selector: S_NUM(0, 100) }, { name: "soh_alert", selector: S_NUM(0, 100) },
      ] },
    ]),
    ADV(lg, [{ name: "updated_entity", selector: S_ENT() }]),
  ],
  "energy-flow-wow-card": [
    { name: "name", selector: S_TXT },
    { name: "solar_entity", selector: S_ENT() },
    EXP(T(lg, "s_grid"), [{ name: "grid_buy_entity", selector: S_ENT() }, { name: "grid_sell_entity", selector: S_ENT() }, { name: "grid_entity", selector: S_ENT() }, { name: "grid_invert", selector: S_BOOL }]),
    EXP(T(lg, "s_bat"), [
      { name: "battery_soc_entity", selector: S_ENT() },
      { name: "battery_power_entity", selector: S_ENT() }, { name: "battery_power_invert", selector: S_BOOL },
      { name: "battery_charge_entity", selector: S_ENT() }, { name: "battery_discharge_entity", selector: S_ENT() },
      { name: "capacity_kwh", selector: S_NUM(0, 200, 0.1, "kWh") }, { name: "reserve", selector: S_NUM(0, 50, 1, "%") },
    ]),
    { name: "home_entity", selector: S_ENT() },
    "__PRICE__",
    EXP(T(lg, "sec_names"), [
      { type: "grid", name: "", flatten: true, schema: [{ name: "solar_name", selector: S_TXT }, { name: "grid_name", selector: S_TXT }, { name: "home_name", selector: S_TXT }, { name: "battery_name", selector: S_TXT }] },
      { name: "default_view", selector: S_SEL([["now", T(lg, "now_c")], ["today", T(lg, "today")]]) }, { name: "idle_threshold", selector: S_NUM(0, 1000) },
      { name: "tap_action", selector: S_SEL(TAP_OPTS(lg)) }, { name: "theme", selector: S_SEL(THEME_OPTS(lg)) }, LANG_SEL(lg), { name: "animations", selector: globalThis.__wowSettings.animSel(lg) },
    ]),
  ],
});

/* Electricity price: fields depend on the selected tariff. */
const tariffOf = (c) => c.tariff || (c.buy_price_entity ? "sensor" : c.price_peak !== undefined || c.price_flat !== undefined || c.price_valley !== undefined ? "2.0td" : "fixed");
/* `tou` (by the hour) is set in the WOW Cards settings or in YAML; the editor only shows it when a card has it. */
const TARIFF_OPTS = (lg, c) => [["fixed", T(lg, "o_fixed")], ["2.0td", T(lg, "o_td")], ...(c?.tariff === "tou" ? [["tou", T(lg, "o_tou")]] : []), ["sensor", T(lg, "o_sensor")]];
/* Energy Flow: the price is the home's, set in WOW Cards settings (the line at the top of the editor). */
const PRICE_EXP = (c, lg) => EXP(T(lg, "price"), [{ name: "show_cost", selector: S_BOOL }]);
/* Smaller cards: inherit the energy flow tariff or use their own. */
const PRICE_TILE = (c, lg, sym) => {
  const tf = c.tariff || (wowOwnPrice(c) ? wowOwnPrice(c).tariff : "inherit"), P = (n) => ({ name: n, selector: S_NUM(0, 2, 0.001, `${sym}/kWh`) });
  return EXP(T(lg, "price"), [
    { name: "show_cost", selector: S_BOOL },
    { name: "tariff", selector: S_SEL([["inherit", T(lg, "o_inherit")], ...TARIFF_OPTS(lg, c)]) },
    ...(tf === "2.0td" ? [{ type: "grid", name: "", flatten: true, schema: [P("price_peak"), P("price_flat"), P("price_valley")] }]
      : tf === "sensor" ? [{ name: "buy_price_entity", selector: S_ENT() }] : tf === "fixed" ? [P("buy_price")] : []),
    ...(tf !== "inherit" ? [P("sell_price")] : []),
  ]);
};
const schemaFor = (t, c, lg, sym) => (SCHEMAS(lg)[t] || []).map((x) => (x === "__PRICE__" ? PRICE_EXP(c, lg, sym) : x === "__PRICE_TILE__" ? PRICE_TILE(c, lg, sym) : x));
const tariffTxt = (p, lang, lg, hass) => {
  if (!p) return "";
  const f = (v) => fnum(Number(v), 3, lang), cur = curOf(hass, p);
  const u = p.tariff === "tou" ? TOU.of(p) : null;
  if (u) return T(lg, "tt_tou", { p: touKeys(u).map((k, i) => `${touName(u, k, (x) => T(lg, x))} ${okN(u.prices[i]) ? f(u.prices[i]) : "–"}`).join(" · "), c: WI.curSym(lang, cur) });
  return p.tariff === "2.0td" ? T(lg, "tt_td", { p: f(p.price_peak), f: f(p.price_flat), v: f(p.price_valley), c: WI.curSym(lang, cur) })
    : p.tariff === "sensor" ? T(lg, "tt_sensor", { id: p.buy_price_entity }) : T(lg, "tt_fixed", { px: fPx(Number(p.buy_price), lang, cur) });
};
/* Helper texts that depend on the current selection. */
function dynHelp(name, hass, c, lg) {
  const lang = WI.fmtLang(hass, c), t = (k, v) => T(lg, k, v);
  if (name === "capacity_kwh") {
    const a = wowCap(hass, { ...c, capacity_kwh: undefined });
    const fx = (v, d) => fnum(v, d, lang), v = a.kwh ? { k: fx(a.kwh, 1), ah: fx(a.ah, 0), v: fx(a.v, 1) } : null;
    if (Number(c.capacity_kwh) > 0) return v ? t("h_cap_manual_auto", v) : t("h_cap_manual");
    return v ? t("h_cap_auto", v) : t("h_cap_none", { ex: `660 Ah × ${fx(51.2, 1)} V = ${fx(33.8, 1)} kWh` });
  }
  if (name === "show_cost") {
    const own = wowOwnPrice(c), sh = homePrice() || legacyPrice(), ty = c.type || "";
    const always = t("h_cost_always");
    if (c.show_cost === false) return t("h_cost_hidden") + always;
    if (/energy-flow/.test(ty)) return t("h_cost_flow") + always;
    if (/battery-wow-card/.test(ty)) return sh ? t("h_cost_bat") + always : t("h_cost_bat_none");
    if (own) return t("h_cost_own", { t: tariffTxt(own, lang, lg, hass) }) + always;
    return sh ? t("h_cost_shared", { t: tariffTxt(sh, lang, lg, hass) }) + always : t("h_cost_none");
  }
  if (name === "reserve") return t("h_reserve");
  if (name === "tariff") return tariffOf(c) === "2.0td" ? t("h_tariff_td") : tariffOf(c) === "tou" ? t("h_tariff_tou") : undefined;
  if (name === "currency") return t("h_currency", { c: WI.curSym(lang, WI.currency(hass, {})) });
  const id = c[name];
  if (typeof id === "string" && /_entity$/.test(name) && !/price|soc/.test(name) && isEnergyState(hass?.states[id])) return t("h_counter");
  return undefined;
}

class EwcEditor extends HTMLElement {
  setConfig(c) { this._config = { ...c }; this._render(); }
  set hass(h) { this._hass = h; this._render(); }
  get _lg() { return WI.lang(this._hass, this._config); }
  _render() {
    if (!this._hass || !this._config) return;
    if (!this._form) {
      this._form = document.createElement("ha-form");
      // label l_<name> and helper h_<name> in the editor's language
      this._form.computeLabel = (s) => { const k = `l_${s.name}`, v = T(this._lg, k); return v === k ? s.name : v; };
      this._form.computeHelper = (s) => {
        const lg = this._lg, k = `h_${s.name}`, h = T(lg, k);
        return _wowHelp(s.name, lg) ?? dynHelp(s.name, this._hass, this._config || {}, lg) ?? (h === k ? undefined : h);
      };
      this._form.addEventListener("value-changed", (ev) => {
        ev.stopPropagation();
        const v = { ...ev.detail.value };
        // Energy Flow follows the home price: an old price of its own goes once the home has one.
        if (/energy-flow/.test(String(v.type || this._config.type)) && homePrice()) PRICE_KEYS.forEach((k) => delete v[k]);
        Object.keys(v).forEach((k) => { if (v[k] === "" || v[k] === undefined || v[k] === null || (Array.isArray(v[k]) && !v[k].length) || (k.startsWith("layout_") && v[k] === "default") || (k === "tariff" && v[k] === "inherit") || (k === "show_cost" && v[k] === true) || (k === "language" && v[k] === "auto")) delete v[k]; });
        this._config = v;
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: globalThis.__wowSettings.edOut(v) }, bubbles: true, composed: true }));
      });
      this.appendChild(this._form);
    }
    const t = String(this._config.type || "").replace("custom:", ""), lg = this._lg;
    const sym = WI.curSym(WI.fmtLang(this._hass, this._config), WI.currency(this._hass, this._config));
    this._form.hass = this._hass;
    const sch = schemaFor(t, this._config, lg, sym), key = JSON.stringify(sch);
    if (key !== this._schKey) { this._schKey = key; this._form.schema = sch; }
    const data = t === "energy-flow-wow-card" ? this._config
      : t === "energy-wow-card" ? { show_cost: true, ...this._config, tariff: this._config.tariff || (wowOwnPrice(this._config) ? wowOwnPrice(this._config).tariff : "inherit") }
      : t === "battery-wow-card" ? { show_cost: true, ...this._config } : this._config;
    this._form.data = globalThis.__wowSettings.edIn({ language: "auto", ...(t === "energy-flow-wow-card" && data.show_cost === undefined ? { show_cost: true } : {}), ...data });
    globalThis.__wowSettings.edLink(this, t === "battery-health-wow-card" ? undefined : "price"); // the home price, at the top of the editor
    if (t === "battery-health-wow-card") this._bhPick(lg);
  }
  /* Battery Health: one button per battery Home Assistant knows, which fills in every field at once. */
  _bhPick(lg) {
    const B = globalThis.__wowBms, h = this._hass;
    if (h.entities !== this._bhEnt) { this._bhEnt = h.entities; this._bhList = B ? B.devices(h).slice(0, 4) : []; }
    const list = this._bhList, done = this._bhDone;
    const key = `${lg}|${done ? `${done.name}|${done.n}` : ""}|${list.map((d) => `${d.id}:${d.n}`).join()}`;
    let box = this.querySelector(":scope > .wow-bh-pick");
    if (box?.dataset.k === key) return;
    box?.remove();
    if (!list.length) return;
    box = document.createElement("div");
    box.className = "wow-bh-pick";
    box.dataset.k = key;
    box.style.cssText = "display:flex;align-items:center;flex-wrap:wrap;gap:6px 8px;padding:10px 12px;margin:0 0 16px;border-radius:12px;font-size:13px;line-height:1.4;color:var(--secondary-text-color);background:rgba(var(--rgb-primary-color,3,169,244),.08)";
    const txt = document.createElement("span");
    txt.style.cssText = "flex:1 1 100%";
    txt.setAttribute("role", "status");
    txt.textContent = done ? T(lg, "bh_done", { n: done.n, d: done.name }) : T(lg, "bh_fill");
    box.appendChild(txt);
    for (const d of list) {
      const b = document.createElement("button");
      b.type = "button";
      b.style.cssText = "padding:6px 12px;border-radius:999px;border:1px solid var(--primary-color);background:none;font:inherit;font-weight:600;color:var(--primary-color);cursor:pointer";
      b.textContent = T(lg, "bh_btn", { d: d.name, n: d.n });
      if (d.model) b.title = d.model;
      b.addEventListener("click", () => {
        // the battery's sensors replace every entity field; name, layout, chemistry and thresholds stay
        const keep = Object.fromEntries(Object.entries(this._config).filter(([k]) => !/_entit(y|ies)$/.test(k)));
        const cfg = { ...keep, ...d.cfg };
        this._bhDone = { name: d.name, n: d.n };
        this._config = cfg;
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: globalThis.__wowSettings.edOut(cfg) }, bubbles: true, composed: true }));
        this._render();
      });
      box.appendChild(b);
    }
    this.insertBefore(box, this._form);
  }
}
if (!customElements.get("energy-wow-editor")) customElements.define("energy-wow-editor", EwcEditor);
/* Ensures ha-form is loaded even if the dashboard has not loaded it yet. */
async function ewcEditor() {
  if (!customElements.get("ha-form")) {
    try { const h = await window.loadCardHelpers?.(); const e = await h?.createCardElement({ type: "entities", entities: [] }); await e?.constructor?.getConfigElement?.(); } catch (e) { /* card helpers not available */ }
  }
  return document.createElement("energy-wow-editor");
}
[EnergyWowCard, BatteryWowCard, BatteryHealthWowCard, EnergyFlowWowCard].forEach((C) => { C.getConfigElement = ewcEditor; });

/* =====================================================================
 * Light / dark theme (all WOW Cards)
 * Follows the Home Assistant mode (hass.themes.darkMode). Option `theme: auto | light | dark`.
 * ===================================================================== */
const ACC = "color-mix(in srgb,rgb(var(--rgb)) 64%,#0f172a)";
/* Prefixes every selector with :host([wow-light]). Splits only at the commas between selectors, not
   inside [stroke^="rgba(255,255,255"] or :is(a,b), which would break the rule and drop it. */
const L = (rules) => rules.trim().split("\n").map((r) => r.trim()).filter(Boolean).map((r) => {
  const i = r.indexOf("{");
  return r.slice(0, i).split(/,(?![^[(]*[\])])/).map((s) => `:host([wow-light]) ${s.trim()}`).join(",") + r.slice(i);
}).join("\n");
const WOW_LIGHT_CSS = L(`
ha-card{background:#fff;color:#0f172a;border-color:rgba(15,23,42,.08);box-shadow:var(--ha-card-box-shadow,0 1px 2px rgba(15,23,42,.05),0 12px 28px -18px rgba(var(--rgb),.55))}
ha-card.on{border-color:rgba(var(--rgb),.38)}
.bg{background:linear-gradient(155deg,#ffffff 0%,#f1f4f9 100%)}
.glow{opacity:calc(var(--k) * .55)}
.sheen{background:linear-gradient(105deg,transparent 38%,rgba(255,255,255,.75) 50%,transparent 62%)}
.val,.hv{text-shadow:none}
.sub,.stt,.cmp .cc span{text-shadow:none}
.name{opacity:.78}
.badge{background:rgba(var(--rgb),.14);color:${ACC}}
.sl{filter:none}
.sd{fill:#0f172a}
.k-cool .parts i{background:rgb(var(--rgb))}
.sub .tg,.ins b,.hs .pill,.pill.c,.hpill,.sub .dot{color:${ACC}}
.stt,.hs .pill[style],.flw .nd{filter:brightness(.72) saturate(1.35)}
.ch,.cmp .cc span,.tpill{color:color-mix(in srgb,rgb(var(--c)) 62%,#0f172a)}
.sub .eur{color:color-mix(in srgb,rgb(var(--ec,var(--rgb))) 62%,#0f172a)}
.bt{background:rgba(15,23,42,.05);border-color:rgba(15,23,42,.1);color:#0f172a}
.bt:hover{background:rgba(15,23,42,.09)}
.pw{background:rgba(15,23,42,.06);color:rgba(15,23,42,.5)}
.pw.on{background:rgba(var(--rgb),.16);color:${ACC};box-shadow:0 0 12px rgba(var(--rgb),.3)}
.x,.btn{background:rgba(15,23,42,.07)}
.x:hover,.btn:hover{background:rgba(15,23,42,.12)}
.x svg{stroke:#0f172a}
.dtk line{stroke:rgba(15,23,42,.15)}
.dtk line.b{stroke:rgba(15,23,42,.32)}
.dtr{stroke:rgba(15,23,42,.07)}
.dar{filter:drop-shadow(0 0 4px rgba(var(--rgb),.35))}
.dvl{fill:#0f172a}
.dsb{fill:rgba(15,23,42,.6)}
.dlb{fill:${ACC}}
.off .dlb{fill:rgba(15,23,42,.5)}
.dcm{fill:#0f172a;stroke:#fff}
.dth .thc{filter:drop-shadow(0 1px 3px rgba(15,23,42,.35))}
.off .dth .thc{stroke:rgba(15,23,42,.25)}
.stg{stroke:rgba(15,23,42,.35)}
.isdial .strip{background:rgba(15,23,42,.06)}
[fill^="rgba(255,255,255"]{fill:rgba(15,23,42,.07)}
[stroke^="rgba(255,255,255"]{stroke:rgba(15,23,42,.22)}
.gl{fill:rgba(255,255,255,.45)}
.bcap{fill:rgba(15,23,42,.28)}
.bout{stroke:rgba(15,23,42,.38)}
.chart [stroke^="rgba(255,255,255"]{stroke:rgba(15,23,42,.09)}
.chart [stroke="rgba(255,255,255,.55)"],.chart [stroke="rgba(255,255,255,.6)"]{stroke:rgba(15,23,42,.5)}
.chart [stroke="rgba(255,255,255,.25)"]{stroke:rgba(15,23,42,.25)}
.chart text{fill:#0f172a}
.band[fill="#fff"]{fill:#0f172a}
.tip{background:rgba(255,255,255,.96);border-color:rgba(15,23,42,.1);color:#0f172a;box-shadow:0 8px 24px rgba(15,23,42,.14)}
.cur{stroke:rgba(15,23,42,.4)}
.cd{stroke:#fff}
.leg b.dash{background:repeating-linear-gradient(90deg,#0f172a 0 3px,transparent 3px 5px) !important}
.ov{background:#f2f4f8;color:#0f172a}
.aur i{opacity:.22 !important;filter:blur(90px)}
.ov.isoff .aur i{opacity:.08 !important}
.grid{background-image:linear-gradient(rgba(15,23,42,.035) 1px,transparent 1px),linear-gradient(90deg,rgba(15,23,42,.035) 1px,transparent 1px)}
.card{background:rgba(255,255,255,.74);border-color:rgba(15,23,42,.07);box-shadow:0 1px 2px rgba(15,23,42,.04)}
.card [style*="border-top"]{border-top-color:rgba(15,23,42,.08) !important}
.st{background:rgba(15,23,42,.04)}
.rgs{background:rgba(242,244,248,.86)}
.rg{background:rgba(15,23,42,.06)}
.rg.on{color:#fff;background:${ACC};box-shadow:0 0 18px rgba(var(--rgb),.35)}
.sg{background:rgba(255,255,255,.85);border-color:rgba(15,23,42,.08)}
.sg.on{color:color-mix(in srgb,rgb(var(--c)) 62%,#0f172a);background:rgba(var(--c),.14)}
.pill{background:rgba(15,23,42,.06)}
.pill.dim{background:rgba(15,23,42,.06);color:rgba(15,23,42,.6)}
.pill.c,.hs .pill{background:rgba(var(--rgb),.14)}
.skel{background:linear-gradient(90deg,rgba(15,23,42,.04),rgba(15,23,42,.09),rgba(15,23,42,.04));background-size:200% 100%}
.hb{box-shadow:0 0 40px rgba(var(--rgb),.25)}
.hb2{background:rgba(15,23,42,.08)}
.hb2 b{background:#0f172a;box-shadow:none}
.pk2 span{background:rgba(15,23,42,.05)}
.soh .tr{stroke:rgba(15,23,42,.07)}
.soh .tk{stroke:rgba(15,23,42,.14)}
.soh .ar{filter:drop-shadow(0 0 4px rgba(var(--sr),.45))}
.cellv i{background:rgba(15,23,42,.15)}
.flw text{fill:#0f172a}
.flw .node .bgc{fill:#fff;filter:drop-shadow(0 2px 6px rgba(15,23,42,.12))}
.flw .node:hover .bgc{fill:#f8fafc}
.flw .lk{stroke:rgba(15,23,42,.08)}
.flw .chips span{background:rgba(15,23,42,.05)}
`);

function wowIsDark(hass, cfg) {
  const t = cfg?.theme || "auto";
  if (t === "dark") return true;
  if (t === "light") return false;
  const d = hass?.themes?.darkMode;
  if (typeof d === "boolean") return d;
  try { return window.matchMedia("(prefers-color-scheme: dark)").matches; } catch (e) { return true; }
}
function wowStyle(root) {
  if (!root || root.querySelector("style.wow-light")) return;
  const s = document.createElement("style");
  s.className = "wow-light";
  s.textContent = WOW_LIGHT_CSS;
  root.appendChild(s);
}
function wowApply(el, hass, cfg) { if (el && hass) el.toggleAttribute("wow-light", !wowIsDark(hass, cfg)); }
/* Adds the light theme to an energy card and its full-screen view by wrapping its own prototype. */
function wowThemeCard(Card) {
  if (!Card || Card.__wowTheme) return;
  Card.__wowTheme = true;
  const P = Card.prototype, hd = Object.getOwnPropertyDescriptor(P, "hass"), b = P._build;
  if (b) P._build = function (...a) { const r = b.apply(this, a); wowStyle(this.shadowRoot); if (this._hass) wowApply(this, this._hass, this._config); return r; };
  if (hd && hd.set) Object.defineProperty(P, "hass", { configurable: true, get: hd.get, set(h) { hd.set.call(this, h); wowStyle(this.shadowRoot); wowApply(this, h, this._config); if (this._dlg) wowApply(this._dlg, h, this._config); } });
}
function wowThemeDialog(Dlg) {
  if (!Dlg || Dlg.__wowTheme) return;
  Dlg.__wowTheme = true;
  const P = Dlg.prototype, o = P.open, rf = P.refresh;
  P.open = function (card, ...a) { wowApply(this, card?._hass, card?._config); const r = o.call(this, card, ...a); wowStyle(this.shadowRoot); return r; };
  if (rf) P.refresh = function (...a) { const r = rf.apply(this, a); wowApply(this, this._card?._hass, this._card?._config); return r; };
}
[EnergyWowCard, BatteryWowCard, BatteryHealthWowCard, EnergyFlowWowCard].forEach(wowThemeCard);
wowThemeDialog(EnergyWowDialog);

/* =====================================================================
 * Per-device layout (phone, tablet, desktop)
 * layout_phone / layout_tablet / layout_desktop override `layout` depending on the device.
 * ===================================================================== */
const WOW_DEV = ["phone", "tablet", "desktop"];
function wowDevice() {
  const w = window.innerWidth || 1200;
  let coarse = false;
  try { coarse = window.matchMedia("(pointer: coarse)").matches; } catch (e) { /* media queries not available */ }
  return w < 600 ? "phone" : w < 1200 || coarse ? "tablet" : "desktop";
}
const wowHasDev = (c) => !!c && WOW_DEV.some((d) => c[`layout_${d}`] && c[`layout_${d}`] !== "default");
function wowResolve(c) {
  if (!wowHasDev(c)) return c;
  const v = c[`layout_${wowDevice()}`];
  return v && v !== "default" ? { ...c, layout: v } : c;
}
function wowDeviceCard(Card) {
  if (!Card || Card.__wowDev) return;
  Card.__wowDev = true;
  const P = Card.prototype, sc = P.setConfig, cc = P.connectedCallback, dc = P.disconnectedCallback;
  P.setConfig = function (c) { this.__raw = c; this.__dev = wowDevice(); return sc.call(this, wowResolve(c)); };
  P.connectedCallback = function (...a) {
    if (cc) cc.apply(this, a);
    if (this.__onDev) return;
    this.__onDev = () => {
      clearTimeout(this.__devT);
      this.__devT = setTimeout(() => {
        const d = wowDevice();
        if (d === this.__dev || !wowHasDev(this.__raw)) { this.__dev = d; return; }
        const before = wowResolve(this.__raw).layout;
        this.__dev = d;
        this.setConfig(this.__raw);
        if (this._hass) this.hass = this._hass;
        if (wowResolve(this.__raw).layout !== before) wowPop(this._card);
      }, 150);
    };
    window.addEventListener("resize", this.__onDev);
  };
  P.disconnectedCallback = function (...a) {
    if (this.__onDev) { window.removeEventListener("resize", this.__onDev); this.__onDev = null; }
    if (dc) dc.apply(this, a);
  };
}
/* Short transition on layout change, so the change is visible rather than abrupt. */
function wowPop(el) {
  if (!el?.animate) return;
  try { if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return; } catch (e) { /* media queries not available */ }
  el.animate([{ opacity: 0.35, transform: "scale(.985)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "cubic-bezier(.2,.8,.2,1)" });
}
const WOW_DEV_SCHEMA = (opts, lg) => ({
  type: "expandable", name: "", flatten: true, title: T(lg, "dev_title"),
  schema: WOW_DEV.map((d) => ({ name: `layout_${d}`, selector: S_SEL([["default", T(lg, "o_same_layout")], ...opts]) })),
});
const _wowHelp = (name, lg) => {
  if (name === "layout_phone") return T(lg, "h_layout_phone", { d: T(lg, `l_layout_${wowDevice()}`) });
  if (name === "layout_desktop") return T(lg, "h_layout_desktop");
  return undefined;
};
const HEALTH_LAYOUTS = (lg) => [["auto", T(lg, "o_auto_height")], ["small", T(lg, "o_small")], ["medium", T(lg, "o_medium")], ["large", T(lg, "o_large")]];
wowDeviceCard(BatteryHealthWowCard);

if (!customElements.get("energy-wow-dialog")) customElements.define("energy-wow-dialog", EnergyWowDialog);
if (!customElements.get("energy-wow-card")) {
  customElements.define("energy-wow-card", EnergyWowCard);
  customElements.define("battery-wow-card", BatteryWowCard);
  customElements.define("battery-health-wow-card", BatteryHealthWowCard);
  customElements.define("energy-flow-wow-card", EnergyFlowWowCard);
  window.customCards = window.customCards || [];
  const hl = WI.haLang();
  window.customCards.push(
    { type: "energy-wow-card", name: "Energy WOW Card", description: T(hl, "desc_energy"), preview: true },
    { type: "battery-wow-card", name: "Battery WOW Card", description: T(hl, "desc_battery"), preview: true },
    { type: "energy-flow-wow-card", name: "Energy Flow WOW Card", description: T(hl, "desc_flow"), preview: true },
    { type: "battery-health-wow-card", name: "Battery Health WOW Card", description: T(hl, "desc_health"), preview: true },
  );
  console.info(`%c ENERGY-WOW-CARD %c v${EWC_VERSION} `, "background:#FF7A00;color:#fff;border-radius:3px 0 0 3px;padding:2px 4px", "background:#4ADE80;color:#0b0d12;border-radius:0 3px 3px 0;padding:2px 4px");
}