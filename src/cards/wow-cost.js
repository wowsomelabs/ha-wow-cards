/*
 * WOW cost · what a device used and what it cost, by tariff period, for every card that measures
 * electricity (loaded through `deps: ["cost"]`).
 *
 * globalThis.__wowCost
 *   price(hass, cfg, t0, t1)   resolves to (t) => price per kWh, or null without a price. A price sensor
 *                              is read as it was at each hour, not as it is now.
 *   hours(hass, energy, power, t0, t1)   kWh of each hour from a meter or, without one, from the mean power.
 *   held(points, kw, t0, t1)   pieces of energy from power readings, each held until the next one.
 *   sum(pieces, price)         { e, cost, avg, per: [{ k, i, e, c }] } from [{ a, b, e }] (kWh).
 *   fmt(hass, cfg, lang)       the formats and texts: kwh, money, per, t, parts, tip, stats, rows, bar, box, hint.
 */
(() => {
  const WI = globalThis.__wowI18n, WS = globalThis.__wowSettings, TOU = globalThis.__wowTariff, V = globalThis.__wowView;
  const HR = 36e5, HALF = HR / 2, DAY = 864e5;
  const RGB = { peak: "251,113,133", flat: "251,191,36", valley: "74,222,128" };
  const I18N = {
    en: { peak: "Peak", flat: "Standard", valley: "Off-peak", when: "When it used it", energy: "Energy", cost: "Cost", avg: "{p}/kWh on average", day: "Per day", year: "At this pace, a year", vs: "{p} vs. before", save: "All of it off-peak would have cost {c}: {s} less.", no_price: "Set your electricity price in the WOW Cards settings and you will see here what it costs, and how much was peak or off-peak.", no_meter: "To see what it uses, what it costs and how much is peak or off-peak, it needs something that measures it, such as a smart plug. Choose its power or its energy in the card's editor." },
    es: { peak: "Punta", flat: "Llano", valley: "Valle", when: "En qué tramo gastó", energy: "Energía", cost: "Coste", avg: "{p}/kWh de media", day: "Al día", year: "A este ritmo, al año", vs: "{p} que antes", save: "Todo en valle habría costado {c}: {s} menos.", no_price: "Pon el precio de tu luz en los ajustes de WOW Cards y aquí verás lo que cuesta y cuánto fue en punta, llano o valle.", no_meter: "Para ver cuánto gasta, cuánto cuesta y en qué tramo, hace falta algo que lo mida, como un enchufe inteligente. Elige su potencia o su energía en el editor de la tarjeta." },
    ca: { peak: "Punta", flat: "Pla", valley: "Vall", when: "En quin tram va gastar", energy: "Energia", cost: "Cost", avg: "{p}/kWh de mitjana", day: "Al dia", year: "A aquest ritme, a l'any", vs: "{p} que abans", save: "Tot en vall hauria costat {c}: {s} menys.", no_price: "Posa el preu de la teva llum als ajustos de WOW Cards i aquí veuràs què costa i quant va ser en punta, pla o vall.", no_meter: "Per veure quant gasta, quant costa i en quin tram, cal alguna cosa que ho mesuri, com un endoll intel·ligent. Tria'n la potència o l'energia a l'editor de la targeta." },
    de: { peak: "Hochtarif", flat: "Normaltarif", valley: "Niedertarif", when: "In welchem Tarif", energy: "Energie", cost: "Kosten", avg: "{p}/kWh im Schnitt", day: "Pro Tag", year: "So weiter, im Jahr", vs: "{p} zu vorher", save: "Alles im Niedertarif hätte {c} gekostet: {s} weniger.", no_price: "Trage deinen Strompreis in den WOW-Cards-Einstellungen ein, dann siehst du hier die Kosten und wie viel im Hoch- oder Niedertarif lag.", no_meter: "Um Verbrauch, Kosten und Tarifzeiten zu sehen, muss etwas messen, zum Beispiel eine smarte Steckdose. Wähle ihre Leistung oder Energie im Karteneditor." },
    nl: { peak: "Piek", flat: "Normaal", valley: "Dal", when: "In welk tarief", energy: "Energie", cost: "Kosten", avg: "gemiddeld {p}/kWh", day: "Per dag", year: "In dit tempo, per jaar", vs: "{p} t.o.v. ervoor", save: "Alles in het daltarief had {c} gekost: {s} minder.", no_price: "Stel je stroomprijs in bij de WOW Cards-instellingen en je ziet hier wat het kost en hoeveel in piek of dal viel.", no_meter: "Om verbruik, kosten en tariefperiodes te zien, moet iets het meten, zoals een slimme stekker. Kies het vermogen of de energie in de kaarteditor." },
    "zh-Hans": { peak: "峰时", flat: "平时", valley: "谷时", when: "用电时段", energy: "用电量", cost: "电费", avg: "平均 {p}/kWh", day: "每天", year: "按此速度，每年", vs: "较之前 {p}", save: "若全部在谷时使用，只需 {c}，可省 {s}。", no_price: "在 WOW Cards 设置中填写电价，即可在此查看电费以及峰、平、谷时段的用电量。", no_meter: "要查看用电量、电费和用电时段，需要能计量的设备，例如智能插座。请在卡片编辑器中选择其功率或电能。" },
  };
  const num = (x) => (x === "" || x == null || isNaN(Number(x)) ? null : Number(x));
  const at = (x) => (typeof x === "number" ? x : Date.parse(x));
  const tou = () => { const p = WS.home?.price, u = p ? TOU.of(p) : null; return TOU.ok(u) ? u : null; };
  const stat = (h, id, t0, t1, types) => V.ws(h, { type: "recorder/statistics_during_period", start_time: new Date(t0).toISOString(), end_time: new Date(t1).toISOString(), statistic_ids: [id], period: "hour", types }).then((r) => r?.[id] || []);

  async function price(h, c, t0, t1) {
    const own = num(c?.price), p = WS.home?.price;
    if (own !== null) return () => own;
    if (!p?.tariff) return null;
    if (p.tariff === "tou" || p.tariff === "2.0td") { const u = tou(); return u ? (t) => TOU.px(u, t) : null; }
    const v = num(p.tariff === "sensor" ? h.states[p.buy_price_entity]?.state : null) ?? num(p.buy_price);
    if (p.tariff !== "sensor") return v === null ? null : () => v;
    const u = String(h.states[p.buy_price_entity]?.attributes?.unit_of_measurement || "").toLowerCase(), k = /mwh/.test(u) ? 0.001 : /kwh/.test(u) ? 1 : /wh/.test(u) ? 1000 : 1;
    const past = new Map((await stat(h, p.buy_price_entity, t0, t1, ["mean"]).catch(() => [])).map((x) => [at(x.start), num(x.mean)]));
    if (v === null && !past.size) return null;
    const mean = v ?? [...past.values()].reduce((a, b) => a + b, 0) / past.size;
    return (t) => (past.get(Math.floor(t / HR) * HR) ?? mean) * k;
  }

  async function hours(h, energy, power, t0, t1) {
    const id = energy || power;
    if (!id) return [];
    const u = h.states[id]?.attributes?.unit_of_measurement, k = { Wh: 1e-3, W: 1e-3, MWh: 1e3, MW: 1e3 }[u] || 1;
    return (await stat(h, id, t0, t1, [energy ? "change" : "mean"])).map((x) => ({ t: at(x.start), e: num(energy ? x.change : x.mean) })).filter((x) => x.e !== null && x.e >= 0).map((x) => ({ t: x.t, a: x.t, b: x.t + HR, e: x.e * k }));
  }

  const held = (pts, kw, t0, t1) => {
    const out = [];
    pts.forEach((p, i) => { const a = Math.max(p.t, t0), b = Math.min(pts[i + 1]?.t ?? t1, t1); if (b > a && p.v > 0) out.push({ a, b, e: (p.v * kw * (b - a)) / HR }); });
    return out;
  };

  /* A piece may cross a change of period, always on a half hour: it is shared out by time. */
  function sum(pieces, px) {
    const u = tou(), own = px?.own, per = {};
    let e = 0, cost = 0;
    for (const s of pieces) {
      e += s.e;
      if (!px) continue;
      for (let x = s.a; x < s.b;) {
        const y = Math.min(s.b, (Math.floor(x / HALF) + 1) * HALF), part = (s.e * (y - x)) / (s.b - s.a), c = part * (px(x) ?? 0);
        cost += c;
        if (u && !own) { const i = TOU.at(u, x), o = (per[i] ??= { i, k: TOU.key(u, i), e: 0, c: 0 }); o.e += part; o.c += c; }
        x = y;
      }
    }
    return { e, cost: px ? cost : null, avg: px && e > 0 ? cost / e : null, per: Object.values(per).sort((a, b) => b.i - a.i) };
  }

  function fmt(h, c, lg) {
    const SHV = globalThis.__wowSheet, fl = WI.fmtLang(h, c), cur = WI.currency(h, c), t = (k, v) => WI.t(I18N, lg, k, v);
    const nf = (v, d) => new Intl.NumberFormat(fl, { maximumFractionDigits: d }).format(v);
    const kwh = (v) => `${nf(v, v < 10 ? 2 : v < 100 ? 1 : 0)} kWh`, money = (v) => WI.money(v, lg, cur);
    const per = (v) => WI.money(v, lg, cur, Math.abs(v * 100 - Math.round(v * 100)) < 0.01 ? 0 : 1);
    const name = (o) => (tou()?.tpl === "it" ? `F${o.i + 1}` : t(o.k));
    const real = (r) => r.per.filter((o) => o.e >= 0.005 * r.e && o.e > 0);
    const F = {
      t, kwh, money, per,
      /* For a stacked bar, and its words. */
      parts: (r) => real(r).map((o) => [o.e, RGB[o.k]]),
      tip: (r) => [kwh(r.e), r.cost >= 0.005 ? money(r.cost) : "", real(r).length > 1 ? real(r).map((o) => `${name(o)} ${nf((o.e / r.e) * 100, 0)} %`).join(", ") : ""].filter(Boolean).join(" · "),
      /* The periods in a few words: «Off-peak», or «Off-peak 70 %, peak 30 %». */
      say: (r) => real(r).filter((o) => o.e >= 0.03 * r.e).map((o, _, l) => (l.length > 1 ? `${name(o)} ${nf((o.e / r.e) * 100, 0)} %` : name(o))).join(", "),
      top: (r) => (real(r).length ? RGB[real(r).reduce((a, b) => (b.e > a.e ? b : a)).k] : null),
      leg: (r) => (real(r).length ? SHV.leg(real(r).map((o) => [`rgb(${RGB[o.k]})`, name(o), "blk"])) : null),
      rows: (r) => real(r).map((o) => ({ l: name(o), v: money(o.c), s: `${kwh(o.e)} · ${nf((o.e / r.e) * 100, 0)} %`, c: RGB[o.k] })),
      /* Figures: days, how many the energy covers; prev, the energy of the period before. */
      stats(r, { days = 0, prev = null } = {}) {
        const d = prev > 0 ? Math.round((r.e / prev - 1) * 100) : null, y = 365 / days;
        return [
          { l: t("energy"), v: kwh(r.e), s: d === null ? "" : t("vs", { p: `${d > 0 ? "+" : d < 0 ? "−" : ""}${Math.abs(d)} %` }) },
          r.cost === null ? null : { l: t("cost"), v: money(r.cost), s: r.avg ? t("avg", { p: per(r.avg) }) : "" },
          days >= 2 ? { l: t("day"), v: kwh(r.e / days), s: r.cost === null ? "" : money(r.cost / days) } : null,
          days >= 6 ? { l: t("year"), v: r.cost === null ? kwh(r.e * y) : `≈ ${money(r.cost * y)}`, s: r.cost === null ? "" : kwh(r.e * y) } : null,
        ];
      },
      /* Peak, standard and off-peak, with what each one cost. save: what waiting for the cheapest would have spared. */
      box(r, save) {
        const l = real(r);
        if (!l.length) return null;
        const bar = SHV.E("div", null, l.map((o) => SHV.E("div", null, null, { style: `flex:${((o.e / r.e) * 1e3).toFixed(0)};background:rgb(${RGB[o.k]})` })), { style: "display:flex;gap:2px;height:8px;border-radius:4px;overflow:hidden;margin:2px 0 8px", "aria-hidden": "true" });
        const low = r.e * Math.min(...tou().prices.map(num).filter((x) => x !== null)), less = r.cost - low;
        return SHV.box(t("when"), [bar,
          SHV.list(l.map((o) => ({ b: name(o), s: `${nf((o.e / r.e) * 100, 0)} % · ${per(o.c / o.e)}/kWh`, v: money(o.c), v2: kwh(o.e), c: RGB[o.k] }))),
          save && less >= 0.05 ? SHV.E("div", null, t("save", { c: money(low), s: money(less) }), { style: "font-size:13.5px;opacity:.8;margin-top:8px" }) : null].filter(Boolean));
      },
      hint: (k) => SHV.box("", SHV.E("div", null, t(k), { style: "font-size:14px;line-height:1.5;opacity:.8" })),
    };
    return F;
  }
  globalThis.__wowCost = { v: 1, price: async (h, c, t0, t1) => { const f = await price(h, c, t0, t1); if (f && num(c?.price) !== null) f.own = true; return f; }, hours, held, sum, fmt, DAY };
})();
