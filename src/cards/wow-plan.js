/*
 * WOW plan · the home a robot vacuum knows, as floors and walls in 3D (loaded through `deps: ["plan"]`).
 *
 * globalThis.__wowPlan
 *   boxes(attrs)          a home from the rooms' boxes alone (a map camera's attributes).
 *   decode(attrs, img)    the same with the true shape of each room, read from the map's image: null when
 *                         the image does not look like the rooms it should have.
 *   trail(attrs, img, h)  where the robot has been on this clean, from the path painted on the live map's image:
 *                         the cells of the home h it goes through, as [x, y] in millimetres, each after a null.
 *   virtual(rooms)        an invented home with the rooms given ([{ id, name, type }]): it can be drawn,
 *                         but no position of the robot means anything in it.
 *   pack(home) unpack(s)  to keep a copy; load(hass, key) and save(hass, key, home) keep it in Home
 *                         Assistant for the whole home, and in this browser when that is not possible.
 *   View                  draws a home in an element: set(home, rotation), then state({ … }) as often as needed.
 *
 * A home is a grid of 10 cm cells: g[row * w + column] is the number of the room (0, none), and x, y in
 * millimetres, as the robot tells them, are at column (x - ox) / cell and row (oy - y) / cell.
 * The drawing is a few still canvases stacked in 3D: only the robot moves, and only by transform.
 */
(() => {
  const CELL = 100, rad = Math.PI / 180;
  const el = (tag, cls, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; parent?.append(e); return e; };
  const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  const nums = (l) => Array.isArray(l) && l.length > 3 && l.every((v) => num(v) !== null);

  /* What a room is, by the type Dreame gives it or by its name, in the languages people name rooms in. */
  const KIND = [
    ["bed", /bed ?room|dormi|habitaci|cuarto$|habitaci(ó|o)|schlaf|slaap|kinder|guest|invitad|卧室/i], ["bath", /bath|toilet|wc|ba(ñ|n)o|aseo|lavabo|bany|badezimmer|badkamer|卫生间|浴室/i],
    ["kitchen", /kitchen|cocina|cuina|küche|keuken|厨房/i], ["hall", /hall|corridor|pasillo|passad|rebedor|recibidor|entrada|entry|flur|gang|走廊/i],
    ["living", /living|lounge|sal(ó|o)n|sala|estar|menjador|comedor|dining|wohn|woon|eet|客厅/i], ["office", /office|study|estudi|despacho|despatx|oficina|büro|kantoor|书房/i],
  ];
  const TYPE = { 1: "living", 2: "bed", 3: "office", 4: "kitchen", 5: "living", 6: "bath", 8: "hall", 12: "office" };
  const kindOf = (r) => TYPE[r.type] || KIND.find(([, re]) => re.test(r.name || ""))?.[0] || "room";
  const furn = (t) => (/\b(bed|cama|llit|bett|litera)\b/i.test(t) && !/side|mesit/i.test(t) ? "bed" : /sof|couch|sill(ó|o)n|armchair|butaca|sessel|bank/i.test(t) ? "sofa" : /toilet|ba(ñ|n)o|wc|bany|inodor/i.test(t) ? "wc" : /litter|arener|sorral|katzenklo/i.test(t) ? "low" : "box");

  const roomsOf = (a) => Object.values(a?.rooms || {}).filter((r) => r && !Array.isArray(r) && ["x0", "y0", "x1", "y1"].every((k) => num(r[k]) !== null) && r.visibility !== "Hidden" && r.x1 > r.x0 && r.y1 > r.y0);

  /* The empty home around those rooms, with a margin for its outer walls. */
  const frame = (a, rs) => {
    const lo = (k) => Math.min(...rs.map((r) => r[k])), hi = (k) => Math.max(...rs.map((r) => r[k]));
    const ox = Math.floor(lo("x0") / CELL - 2) * CELL, oy = Math.ceil(hi("y1") / CELL + 2) * CELL;
    const w = Math.ceil((hi("x1") - ox) / CELL) + 2, h = Math.ceil((oy - lo("y0")) / CELL) + 2;
    if (w * h > 9e4) return null; // a map in units we do not know
    const d = a.charger_position, dock = Array.isArray(d) ? d : d && num(d.x) !== null ? [d.x, d.y, d.a ?? d.angle ?? 0] : null;
    return {
      w, h, cell: CELL, ox, oy, g: new Uint8Array(w * h), dock: dock && dock.slice(0, 3).map(Number),
      rooms: rs.map((r) => ({ id: r.room_id ?? r.id, name: String(r.custom_name || r.name || ""), kind: kindOf(r), wood: /wood|parquet/i.test(r.floor_material || "") || (!r.floor_material && !/bath|kitchen/.test(kindOf(r))), up: /vert/i.test(r.floor_material_direction || "") })),
      furn: (a.furnitures || a.furniture || []).filter((f) => nums([f?.x0, f?.y0, f?.width, f?.height])).slice(0, 40).map((f) => [f.x0, f.y0, f.width, f.height, furn(String(f.type || ""))]),
      rugs: (a.carpets?.length ? a.carpets : a.detected_carpets || []).filter(nums).slice(0, 12).map((c) => { const x = c.filter((_, i) => !(i % 2)), y = c.filter((_, i) => i % 2); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; }),
    };
  };
  const cellsOf = (H, r) => [Math.round((r.x0 - H.ox) / CELL), Math.round((H.oy - r.y1) / CELL), Math.round((r.x1 - H.ox) / CELL), Math.round((H.oy - r.y0) / CELL)];

  /* Rooms that touch get a wall between them, with a door in the middle of what they share. */
  const partitions = (H) => {
    const { w, h, g } = H, src = g.slice(), seam = new Map();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const a = src[y * w + x];
      if (!a) continue;
      for (const [dx, dy] of [[1, 0], [0, 1]]) {
        const b = x + dx < w && y + dy < h ? src[(y + dy) * w + x + dx] : 0;
        if (!b || b === a) continue;
        g[y * w + x] = 0;
        const k = `${Math.min(a, b)}-${Math.max(a, b)}-${dx}`;
        if (!seam.has(k)) seam.set(k, []);
        seam.get(k).push([x, y, a]);
      }
    }
    for (const l of seam.values()) {
      const m = l[l.length >> 1];
      if (l.length < 6) continue;
      for (const [x, y, a] of l) if (Math.hypot(x - m[0], y - m[1]) <= 4) g[y * w + x] = a;
    }
    return H;
  };

  const boxes = (a) => {
    const rs = roomsOf(a), H = rs.length ? frame(a, rs) : null;
    if (!H) return null;
    // Boxes overlap: the room that surrounds the others gives way to the smaller ones.
    rs.map((r, i) => ({ r, i, s: (r.x1 - r.x0) * (r.y1 - r.y0) })).sort((p, q) => q.s - p.s).forEach(({ r, i }) => {
      const [x0, y0, x1, y1] = cellsOf(H, r);
      for (let y = y0; y < y1; y++) H.g.fill(i + 1, y * H.w + x0, y * H.w + x1);
    });
    H.q = 1;
    return partitions(H);
  };

  /*
   * The image paints each room in one of a few colours, or all of them in grey when the robot has not told
   * them apart yet, with walls in another grey, and names, icons, paths and zones on top. What survives all
   * of that is the hue: cleaned floor is the same colour with white in it. Of each cell we keep whether it is
   * floor or wall and its hue; the boxes of the rooms say which room each hue is, and the cells in doubt go to
   * the room next to them, walking on the floor.
   */
  /* From the robot's millimetres to the pixels of the image. */
  const lens = (c) => {
    if (!Array.isArray(c) || c.length < 3) return null;
    const [P, Q, R] = c.map((k) => [k.vacuum.x, k.vacuum.y, k.map.x, k.map.y]), det = (Q[0] - P[0]) * (R[1] - P[1]) - (R[0] - P[0]) * (Q[1] - P[1]);
    if (!det) return null;
    const lin = (i) => { const u = Q[i] - P[i], v = R[i] - P[i], m = (u * (R[1] - P[1]) - v * (Q[1] - P[1])) / det, n = (v * (Q[0] - P[0]) - u * (R[0] - P[0])) / det; return (x, y) => P[i] + m * (x - P[0]) + n * (y - P[1]); };
    return [lin(2), lin(3)];
  };
  /* The wall's grey: the one that touches the nothing around the home. */
  const wallOf = (img) => {
    const edge = new Uint32Array(256), d = img.data, W = img.width, at = (x, y) => (y * W + x) * 4;
    for (let y = 1; y < img.height - 1; y++) for (let x = 1; x < W - 1; x++) { const k = at(x, y); if (d[k + 3] > 250 && Math.max(d[k], d[k + 1], d[k + 2]) - Math.min(d[k], d[k + 1], d[k + 2]) < 8 && (!d[k - 1] || !d[k + 7] || !d[k + 3 - W * 4] || !d[k + 3 + W * 4])) edge[d[k]]++; }
    return edge.indexOf(Math.max(...edge));
  };
  const decode = (a, img) => {
    const rs = roomsOf(a), H = rs.length ? frame(a, rs) : null, eye = H && lens(a.calibration_points);
    if (!eye) return null;
    const [X, Y] = eye, { w, h, g } = H, N = w * h, d = img.data, W = img.width, at = (x, y) => (x < 0 || y < 0 || x >= W || y >= img.height ? -1 : (y * W + x) * 4);
    const grey = wallOf(img);
    const floor = new Uint8Array(N), hue = new Int16Array(N).fill(-1);
    for (let i = 0; i < N; i++) {
      let open = 0, wall = 0, sx = 0, sy = 0, n = 0;
      for (const [u, v] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
        const mx = H.ox + ((i % w) + u) * CELL, my = H.oy - (((i / w) | 0) + v) * CELL, k = at(Math.floor(X(mx, my)), Math.floor(Y(mx, my)));
        if (k < 0 || d[k + 3] < 250) continue; // zones and curtains out of the home are see-through
        const [r, gr, b] = [d[k], d[k + 1], d[k + 2]], hi = Math.max(r, gr, b), lo = Math.min(r, gr, b), df = hi - lo;
        if (df < 8 && Math.abs(hi - grey) < 6) { wall++; continue; }
        open++;
        if (df < 24 || df < hi * 0.12) continue;
        const t = (hi === r ? (gr - b) / df : hi === gr ? 2 + (b - r) / df : 4 + (r - gr) / df) * 60 * rad;
        sx += Math.cos(t); sy += Math.sin(t); n++;
      }
      floor[i] = open > 1 && wall < 2 ? 1 : 0;
      if (floor[i] && n) hue[i] = Math.round((Math.atan2(sy, sx) / rad + 360) % 360) % 360;
    }
    const B = rs.map((r) => cellsOf(H, r)), size = B.map(([x0, y0, x1, y1]) => (x1 - x0) * (y1 - y0)), inside = (i, k, m) => { const x = i % w, y = (i / w) | 0, b = B[k]; return x >= b[0] - m && x < b[2] + m && y >= b[1] - m && y < b[3] + m; };
    const only = new Int16Array(N); // the room of the cells that are in one box; -1, in several
    for (let i = 0; i < N; i++) for (let k = 0; k < B.length; k++) if (inside(i, k, 0)) only[i] = only[i] ? -1 : k + 1;
    // The hues of the map, the most painted first, and the one of each colour of the rooms.
    const hist = new Float64Array(360), peaks = [], far = (p, q) => Math.abs(((p - q + 540) % 360) - 180);
    for (let i = 0; i < N; i++) if (hue[i] >= 0) for (let k = -4; k < 5; k++) hist[(hue[i] + k + 360) % 360] += 5 - Math.abs(k);
    while (peaks.length < 8) { let best = -1; for (let k = 0; k < 360; k++) if (peaks.every((p) => far(p, k) > 11) && (best < 0 || hist[k] > hist[best])) best = k; if (best < 0 || hist[best] < 100) break; peaks.push(best); }
    const peak = (i) => { let b = -1; if (hue[i] >= 0) peaks.forEach((p, k) => { if (far(p, hue[i]) < 11 && (b < 0 || far(p, hue[i]) < far(peaks[b], hue[i]))) b = k; }); return b; };
    const ids = rs.map((r, k) => r.color_index ?? `r${k}`), pairs = [], own = {}, vote = {};
    const cnt = rs.map(() => 0);
    for (let i = 0; i < N; i++) if (only[i] > 0 && floor[i]) cnt[only[i] - 1]++;
    for (let i = 0; i < N; i++) { const k = only[i] - 1, p = k >= 0 ? peak(i) : -1; if (p >= 0) vote[`${ids[k]}|${p}`] = (vote[`${ids[k]}|${p}`] || 0) + 1 / Math.max(60, cnt[k]); }
    for (const k in vote) { const [id, p] = k.split("|"); pairs.push([vote[k], id, +p]); }
    for (const [v, id, p] of pairs.sort((p, q) => q[0] - p[0])) if (v > 0.2 && !(id in own) && !Object.values(own).includes(p)) own[id] = p;
    // A small room inside the boxes of others: the colour in its box that nobody has.
    rs.forEach((_, k) => {
      if (ids[k] in own) return;
      const n = {};
      for (let i = 0; i < N; i++) { const p = inside(i, k, 0) ? peak(i) : -1; if (p >= 0 && !Object.values(own).includes(p)) n[p] = (n[p] || 0) + 1; }
      const [p, v] = Object.entries(n).sort((x, y) => y[1] - x[1])[0] || [];
      if (v > size[k] * 0.1) own[ids[k]] = +p;
    });
    const painted = ids.filter((id) => id in own).length > rs.length / 2;
    let q = [];
    for (let i = 0; i < N; i++) {
      if (!floor[i]) continue;
      if (!painted) { if (only[i] > 0) { g[i] = only[i]; q.push(i); } continue; }
      const p = peak(i); let k = -1;
      if (p >= 0) B.forEach((_, n) => { if (own[ids[n]] === p && inside(i, n, 1) && (k < 0 || size[n] < size[k])) k = n; });
      if (k >= 0) { g[i] = k + 1; q.push(i); }
    }
    const around = (i) => [i % w ? i - 1 : -1, i % w < w - 1 ? i + 1 : -1, i - w, i + w < N ? i + w : -1];
    while (q.length) { const next = []; for (const i of q) for (const n of around(i)) if (n >= 0 && floor[n] && !g[n] && inside(n, g[i] - 1, painted ? 2 : 1)) { g[n] = g[i]; next.push(n); } q = next; }
    // Each patch of equal cells, with its neighbours.
    const patches = () => {
      const seen = new Uint8Array(N), out = [];
      for (let s = 0; s < N; s++) {
        if (seen[s]) continue;
        const l = [s], by = {}; let rim = false; seen[s] = 1;
        for (let k = 0; k < l.length; k++) for (const n of around(l[k])) { if (n < 0) rim = true; else if (g[n] !== g[s]) by[g[n]] = (by[g[n]] || 0) + 1; else if (!seen[n]) { seen[n] = 1; l.push(n); } }
        out.push({ v: g[s], l, by, rim });
      }
      return out;
    };
    const tidy = () => {
      const total = Array(rs.length + 1).fill(0);
      g.forEach((v) => total[v]++);
      for (const { v, l } of patches()) if (v && l.length < Math.max(12, total[v] * 0.06)) { const by = {}; for (const i of l) for (const n of around(i)) if (n >= 0 && g[n] && g[n] !== v) by[g[n]] = (by[g[n]] || 0) + 1; const to = +(Object.entries(by).sort((p, q) => q[1] - p[1])[0]?.[0] || 0); for (const i of l) g[i] = to; }
      // Where furniture stands there is floor too: the holes inside a room, up to 6 m².
      for (const { v, l, by, rim } of patches()) if (!v && !rim && l.length < 600) { const [to, n] = Object.entries(by).sort((p, q) => q[1] - p[1])[0], all = Object.values(by).reduce((x, y) => x + y, 0); if (n > all * 0.8 || l.length < 9) for (const i of l) g[i] = +to; }
    };
    tidy();
    // The edges a laser sees are ragged: each cell takes what most of the ones around it are.
    for (let pass = 0; pass < 3; pass++) {
      const src = g.slice();
      for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
        const n = {}, m = pass ? 1 : 2; let top = src[y * w + x];
        for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) { const v = src[(y + j) * w + x + i]; n[v] = (n[v] || 0) + 1; }
        for (const v in n) if (n[v] >= (pass ? 6 : 15)) top = +v;
        g[y * w + x] = top;
      }
    }
    tidy();
    // A small room that icons cover takes the floor in its box; if a large one is missing, this was not the map.
    const n = Array(rs.length + 1).fill(0), all = size.reduce((x, y) => x + y, 0);
    g.forEach((v) => n[v]++);
    for (let k = 0; k < rs.length; k++) {
      if (n[k + 1] >= size[k] * 0.12) continue;
      if (size[k] > all * 0.08) return null;
      for (let i = 0; i < N; i++) if ((floor[i] || g[i]) && inside(i, k, 0)) g[i] = k + 1;
    }
    H.q = 2;
    return painted ? H : partitions(H);
  };

  /*
   * The path is a thin line with no colour: a light grey on the dark maps and white on the light ones, where
   * the names are white too, so what is around the middle of a room does not count there.
   */
  const trail = (a, img, H) => {
    const eye = lens(a.calibration_points), out = [];
    if (!eye) return out;
    const { w, h, g, cell, ox, oy } = H, [X, Y] = eye, d = img.data, dark = wallOf(img) < 120, names = dark ? [] : roomsOf(a);
    const on = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      if (!g[i]) continue;
      const mx = ox + (i % w) * cell, my = oy - ((i / w) | 0) * cell;
      if (names.some((r) => Math.abs(mx - (r.x ?? (r.x0 + r.x1) / 2)) < 600 && Math.abs(my - (r.y ?? (r.y0 + r.y1) / 2)) < 500)) continue;
      let n = 0;
      for (let t = 0; t < 64; t++) {
        const x = mx + ((t % 8) + 0.5) * cell / 8, y = my - ((t >> 3) + 0.5) * cell / 8, k = (Math.floor(Y(x, y)) * img.width + Math.floor(X(x, y))) * 4, hi = Math.max(d[k], d[k + 1], d[k + 2]), lo = Math.min(d[k], d[k + 1], d[k + 2]);
        if (d[k + 3] > 250 && hi - lo < 10 && (dark ? hi > 185 && hi < 212 : lo > 244)) n++;
      }
      on[i] = n > 1;
    }
    // Loose specks are letters and icons.
    const seen = new Uint8Array(w * h);
    for (let s = 0; s < w * h; s++) {
      if (!on[s] || seen[s]) continue;
      const l = [s]; seen[s] = 1;
      for (let k = 0; k < l.length; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const q = l[k] + j * w + i; if (on[q] && !seen[q]) { seen[q] = 1; l.push(q); } }
      if (l.length > 9) for (const q of l) out.push(null, [ox + ((q % w) + 0.5) * cell, oy - (((q / w) | 0) + 0.5) * cell]);
    }
    return out;
  };

  /* A hall with the rooms on both sides, wider the ones that usually are. */
  const virtual = (list) => {
    const wt = { living: 1.7, office: 1.2, kitchen: 1.1, bed: 1.2, bath: 0.75, room: 1 }, rs = (list || []).slice(0, 16).map((r) => ({ ...r, k: kindOf(r) })), a = { rooms: {}, furnitures: [] };
    const hall = rs.find((r) => r.k === "hall"), rest = rs.filter((r) => r !== hall), side = [[], []], sum = [0, 0];
    const put = (r, x0, y0, x1, y1) => { a.rooms[Object.keys(a.rooms).length] = { ...r, room_id: r.id, x0, y0, x1, y1 }; };
    if (rest.length < 2) {
      put(rest[0] || hall || { id: 0, name: "" }, 0, 0, 7000, 4800);
      a.charger_position = [6500, 2400, 0];
      const H = boxes(a);
      H.q = 0;
      return H;
    }
    rest.sort((p, q) => (wt[q.k] || 1) - (wt[p.k] || 1)).forEach((r) => { const s = sum[0] <= sum[1] ? 0 : 1; side[s].push(r); sum[s] += wt[r.k] || 1; });
    const W = Math.max(8000, Math.max(...sum) * 3000);
    side.forEach((l, s) => {
      let x = 0;
      l.forEach((r) => {
        const x1 = Math.round((x + (W * (wt[r.k] || 1)) / sum[s]) / CELL) * CELL, y0 = s ? 0 : 4200, m = (x + x1) / 2, top = s ? 100 : y0 + 2700;
        put(r, x, y0, x1, y0 + 3000);
        const f = { bed: ["bed", 1500, 1900], living: ["sofa", 2000, 850], office: ["box", 1500, 600], bath: ["wc", 500, 600], kitchen: ["box", x1 - x - 500, 600] }[r.k];
        if (f) a.furnitures.push({ type: { bed: "bed", sofa: "sofa", wc: "toilet", box: "table" }[f[0]], x0: m - f[1] / 2, y0: s ? top : top + 200 - f[2], width: f[1], height: f[2] });
        x = x1;
      });
    });
    put(hall || { id: -1, name: "" }, 0, 3000, W, 4200);
    a.charger_position = [W - 500, 3600, 0];
    const H = boxes(a);
    H.q = 0;
    return H;
  };

  /* ---------- the copy ---------- */
  const pack = (H) => {
    let s = "", i = 0;
    while (i < H.g.length) { let j = i; while (j < H.g.length && H.g[j] === H.g[i]) j++; s += `${H.g[i]}${j - i > 1 ? `:${(j - i).toString(36)}` : ""},`; i = j; }
    return { ...H, v: 1, g: s.slice(0, -1) };
  };
  const unpack = (o) => {
    try {
      if (o?.v !== 1 || !(o.w * o.h > 0) || o.w * o.h > 9e4 || !Array.isArray(o.rooms)) return null;
      const g = new Uint8Array(o.w * o.h);
      let i = 0;
      for (const p of o.g.split(",")) { const [v, n] = p.split(":"), k = n ? parseInt(n, 36) : 1; g.fill(+v, i, i + k); i += k; }
      return i === g.length ? { ...o, g } : null;
    } catch (e) { return null; }
  };
  const KEY = (k) => `wow_plan_${k}`;
  const load = async (h, k) => {
    let o = null;
    try { o = (await h.callWS({ type: "frontend/get_system_data", key: KEY(k) }))?.value; } catch (e) { /* Home Assistant before 2025.12 */ }
    if (!o) try { o = JSON.parse(localStorage.getItem(KEY(k))); } catch (e) { /* unreadable */ }
    return unpack(o);
  };
  const save = async (h, k, H) => {
    const value = pack(H);
    try { localStorage.setItem(KEY(k), JSON.stringify(value)); } catch (e) { /* full or blocked */ }
    if (h.user?.is_admin) try { await h.callWS({ type: "frontend/set_system_data", key: KEY(k), value }); } catch (e) { /* this browser keeps it */ }
  };

  /* ---------- the drawing ---------- */
  /* The home as seen: turned by quarters. at(x, y) takes the robot's millimetres to cells of the drawing. */
  const turn = (H, rot) => {
    const n = (((rot / 90) % 4) + 4) % 4, W = n % 2 ? H.h : H.w, D = n % 2 ? H.w : H.h, g = new Uint8Array(W * D);
    const mv = (u, v) => (n === 1 ? [H.h - v, u] : n === 2 ? [H.w - u, H.h - v] : n === 3 ? [v, H.w - u] : [u, v]);
    for (let y = 0; y < H.h; y++) for (let x = 0; x < H.w; x++) { const [u, v] = mv(x + 0.5, y + 0.5); g[(v | 0) * W + (u | 0)] = H.g[y * H.w + x]; }
    const at = (x, y) => mv((x - H.ox) / H.cell, (H.oy - y) / H.cell);
    const rect = ([x0, y0, x1, y1]) => { const a = at(x0, y0), b = at(x1, y1); return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])]; };
    return { W, D, g, at, rect, deg: (a) => -a + n * 90, odd: n % 2 };
  };
  const TX = 46, TZ = -16, TALL = 5.5; // the camera, and the height of the walls in cells
  const CSS = `.wp{position:absolute;inset:0;overflow:hidden;perspective:1100px}.wp .pl{position:absolute;left:50%;top:50%;transform-style:preserve-3d;transform:translate(-50%,-50%) rotateX(${TX}deg) rotateZ(${TZ}deg)}
.wp canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}.wp .lb{position:absolute;transform-style:preserve-3d;width:0;height:0}
.wp .lb>*{all:unset;box-sizing:border-box;position:absolute;left:0;top:0;white-space:nowrap;max-width:150px;overflow:hidden;text-overflow:ellipsis;font-size:11.5px;font-weight:650;line-height:20px;padding:0 8px;border-radius:99px;color:#fff;background:#0b1013cc;transform:translate(-50%,-50%) translateZ(calc(var(--u)*9)) rotateZ(${-TZ}deg) rotateX(${-TX}deg)}
.wp .lb>.s1{font-size:10px;line-height:17px;padding:0 6px;max-width:84px}.wp .lb>.s2{font-size:10px;line-height:17px;padding:0 5px;max-width:48px}.wp .lb>.out{background:#4b5563e6;color:#e5e7eb}.wp button{cursor:pointer}.wp button::after{content:"";position:absolute;inset:-12px -6px}.wp button:focus-visible{outline:2px solid #fff;outline-offset:2px}.wp .lb>.on{background:rgb(var(--rgb));color:#06201c}.wp .lb>[aria-pressed=true]{background:#fff;color:#0f172a}
.wp .bot,.wp .dk{position:absolute;left:0;top:0;width:0;height:0;transform-style:preserve-3d}.wp .bot{transition:transform var(--dur,0s) linear}.wp .bot i,.wp .dk i{position:absolute;display:block}
.wp .bot i{width:calc(var(--r)*2);height:calc(var(--r)*2);left:calc(var(--r)*-1);top:calc(var(--r)*-1);border-radius:50%;background:var(--b2)}.wp .bot .sh{background:radial-gradient(closest-side,#000a 60%,#0000);width:calc(var(--r)*3);height:calc(var(--r)*3);left:calc(var(--r)*-1.35);top:calc(var(--r)*-1.35)}
.wp .bot .tp{background:radial-gradient(circle,#0000 60%,#0003 63%,#0000 67%),linear-gradient(120deg,var(--b0),var(--b1))}.wp .bot .tu{width:calc(var(--r)*.8);height:calc(var(--r)*.8);left:calc(var(--r)*-.5);top:calc(var(--r)*-.4);background:var(--t1)}.wp .bot .lid{background:radial-gradient(circle at 40% 35%,var(--t0),var(--t1) 75%)}
.wp .bot .bt{width:calc(var(--r)*.22);height:calc(var(--r)*.5);left:calc(var(--r)*.6);top:calc(var(--r)*-.25);border-radius:2px;background:rgb(var(--rgb))}.wp .dk i{width:calc(var(--r)*1.3);height:calc(var(--r)*2.3);left:calc(var(--r)*-.65);top:calc(var(--r)*-1.15);border-radius:3px;background:var(--b2)}.wp .dk .tp{background:linear-gradient(120deg,var(--b0),var(--b1))}
.wp{--b0:#fff;--b1:#dfe3e6;--b2:#a4adb4;--t0:#4b545c;--t1:#1e2429}.wp.bk{--b0:#525a63;--b1:#24292f;--b2:#14181c;--t0:#8a949e;--t1:#3a424a}.still .wp .bot{transition:none}`;

  class View {
    /* o: { px: pixels of the canvases' long side, labels, pick(id): a room was touched } */
    constructor(el0, o = {}) {
      this.o = { px: 640, ...o };
      this.root = el("div", "wp", el0);
      this.root.setAttribute("role", o.pick ? "group" : "img");
      this._ro = new ResizeObserver(() => this._fit());
      this._ro.observe(this.root);
      this.s = {};
    }
    _cv() { const c = document.createElement("canvas"), T = this.T; c.width = T.W * this.S; c.height = T.D * this.S; const x = c.getContext("2d"); x.scale(this.S, this.S); return [c, x]; }

    set(H, rot = "auto") {
      const key = H && `${H.at}|${H.q}|${rot}|${H.w}x${H.h}|${H.rooms.map((r) => r.name)}`;
      if (key === this.key) return;
      this.key = key; this.H = H;
      this.root.replaceChildren();
      if (!H) return;
      const T = (this.T = turn(H, rot === "auto" ? (H.h > H.w * 1.15 ? 90 : 0) : +rot || 0));
      this.S = Math.max(2, Math.min(9, Math.floor(this.o.px / Math.max(T.W, T.D))));
      const pl = (this.pl = el("div", "pl", this.root)), { W, D, g } = T;
      // The height of each thing, layer by layer: walls all of it, furniture some.
      const wall = new Uint8Array(W * D);
      for (let y = 0; y < D; y++) for (let x = 0; x < W; x++) if (!g[y * W + x]) for (let j = -1; j < 2 && !wall[y * W + x]; j++) for (let i = -1; i < 2; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < W && Y < D && g[Y * W + X]) { wall[y * W + x] = 1; break; } }
      this.wall = wall;
      this.mask = this._mask();
      pl.append((this.base = this._floor()));
      [this.dust, this.dx] = this._cv();
      pl.append(this.dust);
      const F = H.furn.map((f) => ({ r: T.rect([f[0], f[1], f[0] + f[2], f[1] + f[3]]), k: f[4] }));
      const n = this.o.px > 400 ? 11 : 5;
      for (let i = 0; i < n; i++) { const c = this._layer((i + 1) / n, F, i, n); c.style.transform = `translateZ(calc(var(--u)*${((i + 1) * TALL) / n}))`; pl.append(c); }
      this._labels();
      const stack = (cls, n, step) => { const e = el("div", cls, pl); for (let i = 0; i < n; i++) el("i", i === n - 1 ? "tp" : "", e).style.transform = `translateZ(calc(var(--r)*${0.1 + i * step}))`; return e; };
      this.dock = null;
      if (H.dock) { const p = T.at(H.dock[0], H.dock[1]), a = T.deg(H.dock[2]) * rad; this.dock = stack("dk", 9, 0.17); this.dp = [p[0] - Math.cos(a) * 1.5, p[1] - Math.sin(a) * 1.5, T.deg(H.dock[2])]; }
      const bot = (this.bot = stack("bot", 5, 0.1));
      const sh = el("i", "sh"); sh.style.transform = "translateZ(.5px)"; bot.prepend(sh);
      for (let i = 0; i < 3; i++) el("i", `tu${i === 2 ? " lid" : ""}`, bot).style.transform = `translateZ(calc(var(--r)*${0.6 + i * 0.09}))`;
      el("i", "bt", bot).style.transform = "translateZ(calc(var(--r)*.53))";
      this.pos = null; this.done = null;
      this._fit();
      this.state(this.s);
    }

    _each(fn) { const { W, D, g } = this.T; for (let y = 0; y < D; y++) for (let x = 0; x < W; x++) { const v = g[y * W + x]; if (v) fn(x, y, v, W); } }

    _floor() {
      const [c, x] = this._cv(), { rooms, rugs } = this.H, T = this.T;
      x.fillStyle = "#8a857c";
      this.wall.forEach((v, i) => { if (v) x.fillRect((i % T.W) - 0.02, ((i / T.W) | 0) - 0.02, 1.04, 1.04); });
      let seed = 7;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, tone = new Map(), wood = (a, b, up) => { const i = up ? a : b, j = Math.floor(((up ? b : a) + ((i * 7) % 12)) / 12), k = `${i}|${j}`; if (!tone.has(k)) tone.set(k, `hsl(${29 + rnd() * 5} ${36 + rnd() * 8}% ${56 + rnd() * 8}%)`); return tone.get(k); };
      this._each((a, b, v, W) => {
        const r = rooms[v - 1], up = r.up !== !!T.odd;
        if (r.wood) { x.fillStyle = wood(a, b, up); x.fillRect(a, b, 1.03, 1.03); x.fillStyle = "#0000001f"; if (up) x.fillRect(a, b, 0.1, 1); else x.fillRect(a, b, 1, 0.1); }
        else { x.fillStyle = "#d3dcdf"; x.fillRect(a, b, 1.03, 1.03); x.fillStyle = "#a3b0b6"; if (!(a % 5)) x.fillRect(a, b, 0.16, 1); if (!(b % 5)) x.fillRect(a, b, 1, 0.16); }
        // the shade of the walls above and to the left
        for (let i = 1; i < 5; i++) if (this.wall[(b - i) * W + a]) { x.fillStyle = `rgba(0,0,0,${0.32 - i * 0.065})`; x.fillRect(a, b, 1.03, 1.03); break; }
        for (let i = 1; i < 4; i++) if (this.wall[b * W + a - i]) { x.fillStyle = `rgba(0,0,0,${0.24 - i * 0.06})`; x.fillRect(a, b, 1.03, 1.03); break; }
      });
      for (const q of rugs) { const [a, b, w, h] = T.rect(q); x.fillStyle = "#8b3f3a"; x.fillRect(a, b, w, h); x.strokeStyle = "#e7c9a5"; x.lineWidth = 0.35; if (w > 3 && h > 3) x.strokeRect(a + 0.8, b + 0.8, w - 1.6, h - 1.6); }
      return c;
    }

    /* The walls with their steps smoothed out, as wide as they are. */
    _mask() {
      const { W, D } = this.T, S = this.S, b = new Float32Array(W * D), v = (x, y) => (x < 0 || y < 0 || x >= W || y >= D ? 0 : this.wall[y * W + x]), k = [1, 2, 1];
      for (let y = 0; y < D; y++) for (let x = 0; x < W; x++) { let t = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) t += v(x + i, y + j) * k[i + 1] * k[j + 1]; b[y * W + x] = t / 16; }
      const c = document.createElement("canvas"), w = (c.width = W * S), h = (c.height = D * S), x = c.getContext("2d"), im = x.createImageData(w, h);
      for (let y = 0; y < h; y++) {
        const fy = Math.min(D - 1.001, Math.max(0, (y + 0.5) / S - 0.5)), j = fy | 0, q = fy - j;
        for (let i = 0; i < w; i++) {
          const fx = Math.min(W - 1.001, Math.max(0, (i + 0.5) / S - 0.5)), n = fx | 0, p = fx - n, o = j * W + n;
          const t = (b[o] * (1 - p) + b[o + 1] * p) * (1 - q) + (b[o + W] * (1 - p) + b[o + W + 1] * p) * q;
          im.data[(y * w + i) * 4 + 3] = Math.max(0, Math.min(1, (t - 0.32) * S * 3 + 0.5)) * 255;
        }
      }
      x.putImageData(im, 0, 0);
      return c;
    }
    /* A slice of the home at that height (0 to 1). */
    _layer(z, F, i, n) {
      const [c, x] = this._cv(), { W, D } = this.T, top = i === n - 1;
      const box = (a, b, w, h, col) => { x.fillStyle = col; x.beginPath(); if (x.roundRect) x.roundRect(a, b, w, h, Math.min(0.8, w / 3, h / 3)); else x.rect(a, b, w, h); x.fill(); };
      for (const { r: [a, b, w, h], k } of F) {
        const tall = Math.max(1, Math.round({ bed: 0.34, sofa: 0.3, wc: 0.3, box: 0.36, low: 0.16 }[k] * n)), col = { bed: "#c9d4e2", sofa: "#64748b", wc: "#eef2f4", box: "#a47a52", low: "#94a3b8" }[k];
        if (i < tall) { box(a, b, w, h, col); if (i < tall - 1) box(a, b, w, h, "#0003"); else if (k === "bed") this._back(a, b, w, h, (q) => box(...q, "#fff"), 0.16, 0.22); }
        else if (z < 0.62 && (k === "bed" || k === "sofa")) this._back(a, b, w, h, (q) => box(...q, k === "bed" ? "#7c5c40" : "#526075"), 0, k === "bed" ? 0.08 : 0.28);
      }
      // Furniture stays inside the rooms; then, the walls.
      x.globalCompositeOperation = "destination-in"; x.drawImage(this.base, 0, 0, W, D);
      x.globalCompositeOperation = "destination-out"; x.drawImage(this.mask, 0, 0, W, D);
      const [m, mx] = this._cv();
      mx.drawImage(this.mask, 0, 0, W, D); mx.globalCompositeOperation = "source-in"; mx.fillStyle = top ? "#f4f1ea" : `hsl(35 9% ${50 + z * 16}%)`; mx.fillRect(0, 0, W, D);
      x.globalCompositeOperation = "source-over"; x.drawImage(m, 0, 0, W, D);
      return c;
    }
    /* The side of a bed or a sofa that is against a wall (of its short sides, the bed). */
    _back(a, b, w, h, fn, from, size) {
      const { W, D, g } = this.T, free = (x, y) => { let n = 0; while (n < 30 && x >= 0 && y >= 0 && x < W && y < D && g[(y | 0) * W + (x | 0)]) { n++; x += dx; y += dy; } return n; };
      let dx, dy, best = null;
      for (const s of [[0, -1], [0, 1], [-1, 0], [1, 0]]) { [dx, dy] = s; const n = free(a + w / 2 + (dx * w) / 2, b + h / 2 + (dy * h) / 2) + (dx ? h > w : w > h) * 0; if (!best || n < best.n) best = { n, s }; }
      const [ux, uy] = best.s, t = (ux ? w : h) * size, o = (ux ? w : h) * from * 0.4;
      fn(ux ? [ux < 0 ? a + o : a + w - t - o, b, t, h] : [a, uy < 0 ? b + o : b + h - t - o, w, t]);
    }

    _labels() {
      const n = this.H.rooms.map(() => [0, 0, 0]), { W, D, g } = this.T, C = [], P = [];
      this._each((x, y, v) => { const o = n[v - 1]; o[0] += x; o[1] += y; o[2]++; });
      this.lb = this.H.rooms.map((r, i) => {
        const o = n[i];
        if (!o[2]) return null;
        // the middle of the room, or the cell of it nearest to there when the room is not square
        const m = [o[0] / o[2], o[1] / o[2]]; let best = m, d = Infinity;
        if (g[(m[1] | 0) * W + (m[0] | 0)] !== i + 1) for (let y = 0; y < D; y++) for (let x = 0; x < W; x++) if (g[y * W + x] === i + 1 && (x - m[0]) ** 2 + (y - m[1]) ** 2 < d) { d = (x - m[0]) ** 2 + (y - m[1]) ** 2; best = [x, y]; }
        C[i] = [best[0] + 0.5, best[1] + 0.5];
        P[i] = [];
        if (!this.o.labels || !r.name) return null;
        const w = el("div", "lb", this.pl), b = el(this.o.pick ? "button" : "span", null, w);
        w.style.left = `${(C[i][0] / W) * 100}%`; w.style.top = `${(C[i][1] / D) * 100}%`;
        b.textContent = r.name; b.title = r.name;
        if (this.o.pick) { b.type = "button"; b.setAttribute("aria-pressed", "false"); b.addEventListener("click", (e) => { e.stopPropagation(); this.o.pick(r.id); }); }
        return b;
      });
      // Other places for the name, the nearest to the middle first.
      this._each((x, y, v) => { if (P[v - 1] && x % 4 === 1 && y % 3 === 1) P[v - 1].push([x + 0.5, y + 0.5]); });
      this.mid = C;
      this.spots = P.map((p, i) => p && [C[i], ...p.sort((a, b) => Math.hypot(a[0] - C[i][0], a[1] - C[i][1]) - Math.hypot(b[0] - C[i][0], b[1] - C[i][1])).slice(0, 40)]);
    }

    _fit() {
      const b = this.root.getBoundingClientRect(), w = this.root.clientWidth || b.width, h = this.root.clientHeight || b.height, T = this.T;
      if (!T || !w || !h || !this.pl) return;
      const cz = Math.cos(TZ * rad), sz = Math.abs(Math.sin(TZ * rad)), cx = Math.cos(TX * rad), top = TALL * Math.sin(TX * rad);
      const u = Math.min(w / ((T.W * cz + T.D * sz) * 1.09), h / (((T.W * sz + T.D * cz) * cx + top) * 1.07));
      Object.assign(this.pl.style, { width: `${T.W * u}px`, height: `${T.D * u}px`, marginTop: `${(top * u) / 2}px` });
      this.root.style.setProperty("--u", `${u}px`);
      this.root.style.setProperty("--r", `${Math.max(1.75 * u, Math.min(w, h) * 0.034)}px`); // true to size, but never too small to see
      this.u = u;
      this._place(0);
      this._thin();
    }
    /* Every room says its name. One that would cover another moves inside its room; if it still does not fit,
       it gets smaller. The small rooms choose first: they have fewer places. */
    _thin() {
      const kept = [], out = this.root.getBoundingClientRect(), { W, D } = this.T;
      this.lb.map((b, i) => [b, this.spots[i]]).filter(([b]) => b).sort((p, q) => p[1].length - q[1].length).forEach(([b, spots]) => {
        const at = (p) => { const s = b.parentNode.style; s.left = `${(p[0] / W) * 100}%`; s.top = `${(p[1] / D) * 100}%`; };
        let best = null;
        for (const size of ["", "s1", "s2"]) {
          b.classList.remove("s1", "s2"); if (size) b.classList.add(size);
          for (const p of spots) {
            at(p);
            const r = b.getBoundingClientRect();
            let bad = (Math.max(0, out.left - r.left) + Math.max(0, r.right - out.right)) * r.height;
            for (const k of kept) bad += Math.max(0, Math.min(r.right, k.right) + 2 - Math.max(r.left, k.left)) * Math.max(0, Math.min(r.bottom, k.bottom) + 1 - Math.max(r.top, k.top));
            if (!best || bad < best.bad) best = { bad, p };
            if (!bad) break;
          }
          if (!best.bad) break;
          if (size !== "s2") best = null;
        }
        at(best.p);
        kept.push(b.getBoundingClientRect());
      });
    }
    _place(ms) {
      if (!this.u || !this.bot) return;
      const put = (e, p) => { e.style.transform = `translate3d(${p[0] * this.u}px,${p[1] * this.u}px,0) rotateZ(${p[2]}deg)`; };
      if (this.dock) put(this.dock, this.dp);
      this.bot.hidden = !this.pos;
      this.bot.style.setProperty("--dur", `${ms / 1000}s`);
      if (this.pos) put(this.bot, this.pos);
    }

    /*
     * s: { pos: [x, y, angle] in the robot's millimetres, room: the id where it is, on: the room to light,
     *      dusty: true while there is a clean under way, clean: ids of the rooms done, out: ids of the ones
     *      left out of it, in grey, no: how to say so,
     *      trail: { pts: where it has been seen, in order, cells: where the map says it has been, rev }, mop, sel: ids chosen,
     *      ms: how long the way to the new position takes, black }
     */
    state(s) {
      this.s = s;
      if (!this.T) return;
      const H = this.H, ids = H.rooms.map((r) => r.id), i = ids.indexOf(s.room);
      let p = null;
      if (s.pos && H.q) { p = this.T.at(s.pos[0], s.pos[1]); p.push(this.T.deg(s.pos[2] || 0)); if (p[0] < -2 || p[1] < -2 || p[0] > this.T.W + 2 || p[1] > this.T.D + 2) p = null; }
      if (!p && s.docked && this.dp) p = [H.q ? this.T.at(H.dock[0], H.dock[1])[0] : this.dp[0], H.q ? this.T.at(H.dock[0], H.dock[1])[1] : this.dp[1], this.dp[2]];
      if (!p && i >= 0 && this.mid[i]) p = [...this.mid[i], 0];
      const was = this.pos;
      if (p && was) { const d = ((((p[2] - was[2]) % 360) + 540) % 360) - 180; p[2] = was[2] + d; } // the short way round
      this.pos = p;
      // Dust while there is work to do, and what has been cleaned on top.
      const out = new Set((s.out || []).map((id) => ids.indexOf(id) + 1)), cell = (q) => this.T.g[(q[1] | 0) * this.T.W + (q[0] | 0)], done = `${s.dusty ? [...(s.clean || [])].sort() : "none"}|${[...out].sort()}|${s.trail?.rev}`;
      const sweep = (way) => { const x = this.dx; x.lineCap = x.lineJoin = "round"; for (const [w, col, op] of [[3.6, "#000", "destination-out"], [2.6, s.mop ? "#7cc8ff66" : "#ffffff1f", "source-over"]]) { x.globalCompositeOperation = op; x.strokeStyle = col; x.lineWidth = w; x.beginPath(); way(x); x.stroke(); } };
      if (done !== this.done) {
        this.done = done;
        const x = this.dx, c = new Set((s.clean || []).map((id) => ids.indexOf(id) + 1));
        x.globalCompositeOperation = "source-over"; x.clearRect(0, 0, this.T.W, this.T.D);
        let seed = 11;
        const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        this._each((a, b, v) => {
          if (out.has(v)) { x.fillStyle = "#6b7280d9"; x.fillRect(a, b, 1.03, 1.03); if ((a + b) % 7 < 1) { x.fillStyle = "#9ca3af80"; x.fillRect(a, b, 1.03, 1.03); } return; }
          if (!s.dusty || c.has(v)) return;
          x.fillStyle = "#4a40368c"; x.fillRect(a, b, 1.03, 1.03); if (rnd() < 0.16) { x.fillStyle = rnd() > 0.5 ? "#2b241d99" : "#8c7f6e99"; x.fillRect(a + rnd() * 0.6, b + rnd() * 0.6, 0.45, 0.4); }
        });
        // Where it has already been, all in one stroke.
        if (s.dusty && s.trail && H.q) sweep((x) => {
          let last = null;
          for (const q of [...s.trail.pts, ...s.trail.cells]) {
            const p = q && this.T.at(q[0], q[1]), v = p && cell(p);
            if (!p || out.has(v) || c.has(v)) { last = null; continue; }
            if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) > 60) x.moveTo(p[0], p[1] - 0.01);
            x.lineTo(p[0], p[1]); last = p;
          }
        });
      }
      if (s.dusty && s.work && H.q && p && was && !out.has(cell(p)) && Math.hypot(p[0] - was[0], p[1] - was[1]) < 60) {
        sweep((x) => { x.moveTo(was[0], was[1]); x.lineTo(p[0], p[1]); });
      }
      this.root.classList.toggle("bk", !!s.black);
      this.lb.forEach((b, k) => { if (!b) return; b.classList.toggle("on", s.on === ids[k]); const no = out.has(k + 1); b.classList.toggle("out", no); b.title = this.H.rooms[k].name + (no && s.no ? ` · ${s.no}` : ""); if (no && s.no) b.setAttribute("aria-label", b.title); else b.removeAttribute("aria-label"); if (this.o.pick) b.setAttribute("aria-pressed", String(!!s.sel?.includes(ids[k]))); });
      this._place(was ? s.ms || 0 : 0);
    }
    destroy() { this._ro.disconnect(); this.root.remove(); }
  }

  globalThis.__wowPlan = { boxes, decode, trail, virtual, pack, unpack, load, save, View, CSS, kindOf };
})();
