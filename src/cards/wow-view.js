/*
 * WOW view · what every fullscreen view shares, old and new (loaded through `deps: ["view"]`).
 *
 * globalThis.__wowView
 *   ws(hass, msg, { bg })   hass.callWS for history and statistics. A long history is asked for a day at
 *                   a time, a few at once, and the days that are over are kept: going from 7 to 30 days
 *                   only asks for the 23 that are missing. Same result as one single call. `bg`: a card
 *                   loading on its own, which no open view should count or cancel.
 *   show(panel, lang)   «Collecting data… 40 %» on top of a view's panel, moving with those requests. It
 *                   goes away when the panel is filled, and what was still to be asked is dropped if it
 *                   goes away before (another range, the view closed).
 *   top(view)       a gear beside the close button that opens Home Assistant's own dialog, where an
 *                   entity is set up; every view gets it through __wowSwipe (wow-core.js).
 *   control(hass, id, lang)   the control of a number, a select, a switch or a button, or null; its
 *                   set(hass) keeps it up to date.
 *   stuck(hass, id, lang)     for a door or window sensor that stayed open: mark it as closed, with
 *                   confirmation, or null. Also with set(hass).
 */
(() => {
  const WI = globalThis.__wowI18n; // from wow-core.js
  const DAY = 864e5, AT_ONCE = 4, KEEP = 2e5;
  const I18N = {
    en: { load: "Collecting data…", left: "about {s} s left", value: "Value", press: "Press", less: "Less", more: "More", err: "It could not be sent. Try again.",
      st_t: "Is it really closed?", st_s: "If the sensor missed it, mark it as closed. It will read closed until the sensor reports again, and your automations and alarm will also see it closed.", st_b: "Mark as closed", st_sure: "Tap again to confirm", st_ok: "Marked as closed" },
    es: { load: "Recopilando datos…", left: "quedan unos {s} s", value: "Valor", press: "Pulsar", less: "Menos", more: "Más", err: "No se ha podido enviar. Vuelve a intentarlo.",
      st_t: "¿Está cerrada de verdad?", st_s: "Si el sensor no se ha enterado, márcala como cerrada. Constará cerrada hasta que el sensor vuelva a avisar, y tus automatizaciones y la alarma también la verán cerrada.", st_b: "Marcar como cerrada", st_sure: "Toca otra vez para confirmar", st_ok: "Marcada como cerrada" },
    ca: { load: "Recopilant dades…", left: "queden uns {s} s", value: "Valor", press: "Prem", less: "Menys", more: "Més", err: "No s'ha pogut enviar. Torna-ho a provar.",
      st_t: "Està tancada de debò?", st_s: "Si el sensor no se n'ha assabentat, marca-la com a tancada. Constarà tancada fins que el sensor torni a avisar, i les automatitzacions i l'alarma també la veuran tancada.", st_b: "Marca-la com a tancada", st_sure: "Toca un altre cop per confirmar", st_ok: "Marcada com a tancada" },
    de: { load: "Daten werden gesammelt…", left: "noch etwa {s} s", value: "Wert", press: "Drücken", less: "Weniger", more: "Mehr", err: "Senden fehlgeschlagen. Versuche es noch einmal.",
      st_t: "Ist sie wirklich geschlossen?", st_s: "Falls der Sensor es nicht bemerkt hat, markiere sie als geschlossen. Das gilt, bis der Sensor sich wieder meldet; auch deine Automationen und die Alarmanlage sehen sie dann als geschlossen.", st_b: "Als geschlossen markieren", st_sure: "Zum Bestätigen nochmal tippen", st_ok: "Als geschlossen markiert" },
    nl: { load: "Gegevens verzamelen…", left: "nog ongeveer {s} s", value: "Waarde", press: "Indrukken", less: "Minder", more: "Meer", err: "Verzenden mislukt. Probeer het opnieuw.",
      st_t: "Is hij echt dicht?", st_s: "Heeft de sensor het gemist, markeer hem dan als gesloten. Dat geldt tot de sensor zich weer meldt; ook je automatiseringen en het alarm zien hem dan als gesloten.", st_b: "Markeren als gesloten", st_sure: "Tik nog eens om te bevestigen", st_ok: "Gemarkeerd als gesloten" },
    "zh-Hans": { load: "正在收集数据…", left: "约剩 {s} 秒", value: "数值", press: "按下", less: "减少", more: "增加", err: "发送失败，请重试。",
      st_t: "真的关好了吗？", st_s: "如果传感器没有察觉，可将其标记为已关闭。在传感器再次上报之前都会显示为已关闭，自动化和警报也会认为它已关闭。", st_b: "标记为已关闭", st_sure: "再点一次确认", st_ok: "已标记为关闭" },
  };
  const T = (lg, k, v) => WI.t(I18N, lg, k, v);
  const el = (tag, css, kids = [], at = {}) => {
    const e = document.createElement(tag);
    if (css) e.style.cssText = css;
    for (const k in at) e.setAttribute(k, at[k]);
    e.append(...[].concat(kids));
    return e;
  };

  /* ---------- history in pieces ---------- */
  const cache = new Map(); // "id|kind|size|start" → rows, the least used first
  let kept = 0, sink = null;
  const keep = (k, rows) => {
    if (cache.has(k)) { kept -= cache.get(k).length; cache.delete(k); }
    cache.set(k, rows); kept += rows.length;
    for (const [o, r] of cache) { if (kept <= KEEP) break; cache.delete(o); kept -= r.length; }
  };
  const count = (s, all, done) => { if (s) { s.all += all; s.done += done; s.draw(); } };
  const at = (r) => (r.lu != null ? r.lu * 1e3 : r.lc != null ? r.lc * 1e3 : Date.parse(r.last_updated || r.last_changed));

  async function ws(hass, msg, { bg } = {}) {
    const s = !bg && sink?.el.isConnected ? sink : null, t0 = Date.parse(msg.start_time), t1 = Date.parse(msg.end_time);
    if (!msg.type.startsWith("history/") || !(t1 - t0 > 1.5 * DAY)) {
      count(s, 1, 0);
      try { return (await hass.callWS(msg)) || {}; } finally { count(s, 0, 1); }
    }
    const size = t1 - t0 > 62 * DAY ? 3 * DAY : DAY, ids = msg.entity_ids, kind = msg.no_attributes ? "" : "a", first = Math.floor(t0 / size) * size;
    const parts = [];
    for (let a = first; a < t1; a += size) parts.push({ a, b: Math.min(a + size, t1), over: a + size < Date.now() - 6e5 });
    count(s, parts.length, 0);
    const todo = [...parts].reverse(), key = (id, p) => `${id}|${kind}|${size}|${p.a}`;
    const work = async () => {
      for (let p; (p = todo.pop());) {
        if (s && !s.el.isConnected) return; // nobody is waiting for it any more
        p.r = {};
        const need = ids.filter((id) => {
          const c = p.over && cache.get(key(id, p));
          if (c) { p.r[id] = c; keep(key(id, p), c); }
          return !c;
        });
        if (need.length) {
          const r = (await hass.callWS({ ...msg, start_time: new Date(p.a).toISOString(), end_time: new Date(p.b).toISOString(), entity_ids: need })) || {};
          for (const id of need) { p.r[id] = r[id] || []; if (p.over) keep(key(id, p), p.r[id]); }
        }
        count(s, 0, 1);
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, work));
    // Each piece starts by repeating the state it finds: only the one at t0 is news.
    const out = {};
    for (const id of ids) {
      const rows = [];
      let start = null;
      for (const p of parts) for (const r of p.r?.[id] || []) {
        const t = at(r);
        if (t <= t0) start = r; else if (t > p.a && t <= p.b) rows.push(r);
      }
      if (start) { const { lc, ...r } = start; rows.unshift({ ...r, lu: t0 / 1e3 }); } // eslint-disable-line no-unused-vars
      out[id] = rows;
    }
    return out;
  }

  /* ---------- the wait ---------- */
  function show(panel, lg) {
    const bar = el("i", "display:block;height:100%;width:0;border-radius:3px;background:rgb(var(--rgb,56,189,248));transition:width .35s ease-out"), what = el("b", "font-weight:600", T(lg, "load")), pct = el("span", "margin-left:auto;font-variant-numeric:tabular-nums;font-weight:600");
    const eta = el("div", "font-size:12.5px;opacity:.7;min-height:1.4em;margin-top:8px");
    const box = el("div", "display:none", [
      el("div", "display:flex;gap:10px;font-size:15px;margin-bottom:10px", [what, pct]),
      el("div", "height:6px;border-radius:3px;overflow:hidden;background:rgba(127,127,127,.25)", bar), eta,
    ], { class: "card wload", role: "progressbar", "aria-label": T(lg, "load"), "aria-valuemin": 0, "aria-valuemax": 100 });
    const from = Date.now();
    let was = 0;
    const s = sink = { el: box, all: 0, done: 0, draw() {
      if (s.all < 2) return;
      const p = was = Math.max(was, Math.min(99, Math.round((s.done / s.all) * 100))), gone = (Date.now() - from) / 1e3, left = (gone / s.done) * (s.all - s.done);
      bar.style.width = `${p}%`; pct.textContent = `${p} %`; box.setAttribute("aria-valuenow", p);
      eta.textContent = s.done > 3 && left >= 2 ? T(lg, "left", { s: Math.round(left) }) : "";
    } };
    panel.prepend(box);
    // Only if it takes a moment: a view that opens at once must not flash. With one single request there is no percentage, so the bar comes and goes.
    setTimeout(() => {
      if (!box.isConnected) return;
      box.style.display = "";
      if (s.all < 2) { bar.style.width = "35%"; if (!matchMedia("(prefers-reduced-motion: reduce)").matches) bar.animate?.([{ transform: "translateX(-100%)" }, { transform: "translateX(290%)" }], { duration: 1400, iterations: Infinity }); }
    }, 350);
  }

  /* ---------- the gear ---------- */
  const GEAR = "M12 15.5A3.5 3.5 0 0 1 8.5 12 3.5 3.5 0 0 1 12 8.5a3.5 3.5 0 0 1 3.5 3.5 3.5 3.5 0 0 1-3.5 3.5m7.43-2.53c.04-.32.07-.64.07-.97s-.03-.66-.07-1l2.11-1.63c.19-.15.24-.42.12-.64l-2-3.46c-.12-.22-.39-.31-.61-.22l-2.49 1c-.52-.39-1.06-.73-1.69-.98l-.37-2.65A.506.506 0 0 0 14 2h-4c-.25 0-.46.18-.5.42l-.37 2.65c-.63.25-1.17.59-1.69.98l-2.49-1c-.22-.09-.49 0-.61.22l-2 3.46c-.13.22-.07.49.12.64L4.57 11c-.04.34-.07.67-.07 1s.03.65.07.97l-2.11 1.66c-.19.15-.25.42-.12.64l2 3.46c.12.22.39.3.61.22l2.49-1.01c.52.4 1.06.74 1.69.99l.37 2.65c.04.24.25.42.5.42h4c.25 0 .46-.18.5-.42l.37-2.65c.63-.26 1.17-.59 1.69-.99l2.49 1.01c.22.08.49 0 .61-.22l2-3.46c.12-.22.07-.49-.12-.64z";
  function top(view) {
    const mi = view.querySelector(".mi"), x = view.querySelector(".x");
    if (!mi || mi.hidden || !x) return;
    const b = el("button", "all:unset;cursor:pointer;width:38px;height:38px;border-radius:50%;background:rgba(127,127,127,.18);display:grid;place-items:center;flex:none;margin-left:auto", [], { type: "button", class: "gear" });
    const g = document.createElementNS("http://www.w3.org/2000/svg", "svg"), p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    g.setAttribute("viewBox", "0 0 24 24"); g.style.cssText = "width:20px;height:20px;fill:currentColor"; p.setAttribute("d", GEAR);
    g.append(p); b.append(g);
    b.addEventListener("focus", () => { b.style.outline = b.matches(":focus-visible") ? "2px solid currentColor" : ""; });
    b.addEventListener("blur", () => { b.style.outline = ""; });
    b.addEventListener("click", () => mi.click());
    x.before(b);
    const name = () => { b.title = mi.textContent; b.setAttribute("aria-label", mi.textContent || "Home Assistant"); };
    name(); setTimeout(name);
  }

  /* ---------- controls ---------- */
  const CSS = ".wctl{width:100%;max-width:420px;margin:14px auto 0;box-sizing:border-box;padding:12px 14px;border-radius:18px;background:rgba(127,127,127,.12);display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;font-size:14px;text-align:center}.wctl[hidden]{display:none}" +
    ".wctl button,.wctl select,.wctl input[type=number]{all:unset;box-sizing:border-box;min-height:44px;min-width:44px;padding:0 16px;border-radius:12px;background:rgba(127,127,127,.2);font-weight:600;font-size:15px;text-align:center;cursor:pointer}.wctl input[type=number]{cursor:text;flex:1;min-width:90px;font-size:18px;appearance:textfield;-moz-appearance:textfield}.wctl select{flex:1;text-align-last:center}.wctl option{color:#111;background:#fff}" +
    ".wctl button:focus-visible,.wctl select:focus-visible,.wctl input:focus-visible{outline:2px solid currentColor;outline-offset:2px}.wctl input[type=range]{flex:1;min-width:180px;height:44px;margin:0;accent-color:rgb(var(--rgb));cursor:pointer}.wctl output{min-width:72px;font-size:18px;font-weight:600;font-variant-numeric:tabular-nums}.wctl p{margin:0;flex:1 1 100%;line-height:1.45;font-size:13px;opacity:.85}.wctl p b{display:block;font-size:14.5px;margin-bottom:2px}.wctl .sure{background:rgba(251,146,60,.4)}.wctl .err{color:#f87171;opacity:1}";
  const TOGGLE = ["switch", "input_boolean", "light", "fan", "automation", "siren", "humidifier"], PRESS = { button: "press", input_button: "press", script: "turn_on", scene: "turn_on" };
  const wrap = (kids) => el("div", "", [el("style", "", CSS), ...kids], { class: "wctl" });

  function control(hass, id, lg) {
    const d = String(id).split(".")[0], st = hass?.states[id];
    if (!st) return null;
    let h = hass, err;
    const word = (s) => (h.formatEntityState ? h.formatEntityState(h.states[id], s) : s), name = st.attributes?.friendly_name || id;
    const send = async (dom, srv, data) => {
      err?.remove();
      try { await h.callService(dom, srv, { entity_id: id, ...data }); } catch (e) { err = el("p", "", T(lg, "err"), { class: "err", role: "alert" }); w.append(err); }
    };
    let w, set;
    if (d === "number" || d === "input_number") {
      const a = st.attributes || {}, min = Number(a.min ?? 0), max = Number(a.max ?? 100), step = Number(a.step) || 1, unit = a.unit_of_measurement || "";
      const slide = a.mode === "slider" || (a.mode !== "box" && (max - min) / step <= 256), dec = (String(step).split(".")[1] || "").length;
      const inp = el("input", "", [], { type: slide ? "range" : "number", min, max, step, inputmode: "decimal", "aria-label": name });
      const out = el(slide ? "output" : "span", slide ? "" : "font-weight:600");
      const say = () => { out.textContent = slide ? `${Number(inp.value).toLocaleString(lg, { maximumFractionDigits: dec })}${unit ? ` ${unit}` : ""}` : unit; };
      const save = () => {
        const v = Math.min(max, Math.max(min, Number(inp.value)));
        if (inp.value === "" || isNaN(v)) return set(h);
        inp.value = v.toFixed(dec); say(); inp._t = Date.now();
        if (v !== Number(h.states[id]?.state)) send(d, "set_value", { value: v });
      };
      inp.addEventListener("input", () => { inp._t = Date.now(); say(); });
      inp.addEventListener("change", save);
      const by = (k, txt, lab) => { const b = el("button", "", txt, { type: "button", "aria-label": `${lab}: ${name}` }); b.addEventListener("click", () => { inp.value = (Number(inp.value) + k * step).toFixed(dec); save(); }); return b; };
      w = wrap([by(-1, "−", T(lg, "less")), inp, out, by(1, "+", T(lg, "more"))]);
      // what is being typed or dragged is not overwritten by the state that arrives meanwhile
      set = (x) => { h = x; const v = Number(h.states[id]?.state); if (Date.now() - (inp._t || 0) < 3e3 || w.getRootNode().activeElement === inp && !slide) return; if (!isNaN(v)) { inp.value = v; say(); } };
    } else if (d === "select" || d === "input_select") {
      const sel = el("select", "", [], { "aria-label": name });
      sel.addEventListener("change", () => send(d, "select_option", { option: sel.value }));
      w = wrap([sel]);
      let had = "";
      set = (x) => {
        h = x;
        const o = h.states[id]?.attributes?.options || [];
        if (had !== o.join("|")) { had = o.join("|"); sel.replaceChildren(...o.map((v) => el("option", "", word(v), { value: v }))); }
        sel.value = h.states[id]?.state;
      };
    } else if (TOGGLE.includes(d)) {
      const b = el("button", "flex:1", [], { type: "button", role: "switch", "aria-label": name });
      b.addEventListener("click", () => send("homeassistant", h.states[id]?.state === "on" ? "turn_off" : "turn_on"));
      w = wrap([b]);
      set = (x) => { h = x; const on = h.states[id]?.state === "on"; b.setAttribute("aria-checked", on); b.textContent = word(h.states[id]?.state); b.style.background = on ? "rgba(var(--rgb),.4)" : ""; };
    } else if (PRESS[d]) {
      const b = el("button", "flex:1", T(lg, "press"), { type: "button", "aria-label": `${T(lg, "press")}: ${name}` });
      b.addEventListener("click", () => send(d, PRESS[d]));
      w = wrap([b]);
      set = (x) => { h = x; };
    } else return null;
    w.set = set;
    set(hass);
    return w;
  }

  /* A contact that did not notice the door closing. Home Assistant keeps the state it is given until the sensor writes its own again; only administrators may do it. */
  const CONTACT = ["door", "window", "garage_door", "opening"];
  function stuck(hass, id, lg) {
    if (!String(id).startsWith("binary_sensor.") || !hass?.user?.is_admin || !CONTACT.includes(hass.states[id]?.attributes?.device_class)) return null;
    let h = hass, t, done = false;
    const b = el("button", "", T(lg, "st_b"), { type: "button" }), p = el("p", "", [el("b", "", T(lg, "st_t")), T(lg, "st_s")]), w = wrap([p, b]);
    const calm = () => { clearTimeout(t); b.classList.remove("sure"); b.textContent = T(lg, "st_b"); };
    b.addEventListener("click", async () => {
      if (!b.classList.contains("sure")) { b.classList.add("sure"); b.textContent = T(lg, "st_sure"); t = setTimeout(calm, 5e3); return; }
      calm();
      const st = h.states[id];
      if (st?.state !== "on") return;
      try {
        await h.callApi("POST", `states/${id}`, { state: "off", attributes: st.attributes });
        done = true; b.hidden = true; b.style.display = "none"; p.textContent = `✓ ${T(lg, "st_ok")}`; p.setAttribute("role", "status");
      } catch (e) { p.textContent = T(lg, "err"); p.className = "err"; }
    });
    w.set = (x) => { h = x; w.hidden = !done && h.states[id]?.state !== "on"; };
    w.set(hass);
    return w;
  }

  globalThis.__wowView = { v: 1, ws, show, top, control, stuck };
})();
