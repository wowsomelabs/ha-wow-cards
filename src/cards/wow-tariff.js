/*
 * WOW tariff · the electricity price by the hour, shared by the energy cards and the settings
 * (loaded through `deps: ["tariff"]`, so dashboards without energy cards never download it).
 *
 * globalThis.__wowTariff
 *   of(price)                a time-of-use tariff (`tariff: tou`, or the older `2.0td`) as one
 *                            schedule, or null: { tpl, n, prices, wk, sat, sun, hol }.
 *   at(tou, t) / px(tou, t)  the period (0 is the dearest) and its price at time t.
 *   next(tou, t)             when the period changes next: { t, i }.
 *   key(tou, i), TPL, mk     period key (peak, flat, valley), the templates, and a schedule from ranges.
 */
(() => {
  /*
   * Time-of-use tariffs. A day is 48 half hours, written as a string of period numbers
   * (0 is the dearest): one for Monday to Friday, one for Saturday and one for Sunday and holidays.
   * Templates hold the usual national schedules; any change makes it the user's own ("mine").
   * Holidays: a Workday binary sensor (off on a weekday = holiday, known for today only) and, for
   * the Spanish template, the national holidays on fixed dates.
   */
  const mk = (base, ranges = []) => {
    const a = Array(48).fill(base);
    ranges.forEach(([f, to, i]) => { for (let k = Math.round(f * 2); k < Math.round(to * 2); k++) a[k] = i; });
    return a.join("");
  };
  const ALL = (i) => mk(i);
  const TPL = {
    es: { n: 3, wk: mk(1, [[0, 8, 2], [10, 14, 0], [18, 22, 0]]), sat: ALL(2), sun: ALL(2), hol: "es" },
    it: { n: 3, wk: mk(2, [[7, 8, 1], [8, 19, 0], [19, 23, 1]]), sat: mk(2, [[7, 23, 1]]), sun: ALL(2) },
    fr: { n: 2, wk: mk(0, [[0, 6, 1], [22, 24, 1]]), sat: mk(0, [[0, 6, 1], [22, 24, 1]]), sun: mk(0, [[0, 6, 1], [22, 24, 1]]) },
    uk: { n: 2, wk: mk(0, [[0.5, 7.5, 1]]), sat: mk(0, [[0.5, 7.5, 1]]), sun: mk(0, [[0.5, 7.5, 1]]) },
  };
  const ES_HOLI = ["1-1", "1-6", "5-1", "8-15", "10-12", "11-1", "12-6", "12-8", "12-25"];
  const okP = (x) => x !== undefined && x !== null && x !== "" && !isNaN(Number(x));
  const DAY = /^[0-2]{48}$/;
  const tou = (p) => {
    if (!p || typeof p !== "object") return null;
    if (p.tariff === "2.0td") return { tpl: "es", ...TPL.es, prices: [p.price_peak, p.price_flat, p.price_valley] };
    if (p.tariff !== "tou") return null;
    const o = p.tou && typeof p.tou === "object" ? p.tou : {}, b = TPL[o.tpl] || TPL.es, n = o.n === 2 || o.n === 3 ? o.n : b.n;
    const day = (k) => (DAY.test(o[k] || "") ? o[k] : b[k]);
    return { tpl: TPL[o.tpl] ? o.tpl : "mine", n, prices: Array.isArray(o.prices) ? o.prices.slice(0, n) : [], wk: day("wk"), sat: day("sat"), sun: day("sun"), hol: o.hol ?? b.hol ?? "" };
  };
  const sameDay = (a, b) => a.toDateString() === b.toDateString();
  const holiday = (u, d) => {
    if (u.hol === "es" || u.tpl === "es") { if (ES_HOLI.includes(`${d.getMonth() + 1}-${d.getDate()}`)) return true; }
    const st = u.hol && u.hol.includes(".") ? globalThis.__wowSettings.h?.states?.[u.hol] : null, wd = d.getDay();
    return !!st && st.state === "off" && wd > 0 && wd < 6 && sameDay(d, new Date());
  };
  const at = (u, t) => {
    const d = new Date(t), wd = d.getDay(), row = wd === 0 || holiday(u, d) ? u.sun : wd === 6 ? u.sat : u.wk;
    return Math.min(u.n - 1, Number(row[d.getHours() * 2 + (d.getMinutes() >= 30 ? 1 : 0)]) || 0);
  };
  const px = (u, t) => {
    const v = u.prices[at(u, t)];
    if (okP(v)) return Number(v);
    const any = u.prices.find(okP);
    return any !== undefined ? Number(any) : null;
  };
  const next = (u, t) => {
    const i = at(u, t), d = new Date(t);
    d.setMinutes(d.getMinutes() >= 30 ? 60 : 30, 0, 0);
    for (let k = 0; k < 8 * 48; k++, d.setMinutes(d.getMinutes() + 30)) { const j = at(u, d.getTime()); if (j !== i) return { t: d.getTime(), i: j }; }
    return null;
  };
  const key = (u, i) => (u.n === 2 ? ["peak", "valley"] : ["peak", "flat", "valley"])[i];
  globalThis.__wowTariff = { v: 1, TPL, mk, of: tou, at, px, next, key, ok: (u) => !!u && u.prices.some(okP) };
})();
