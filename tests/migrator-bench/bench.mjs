/*
 * Migrator bench: runs the migrator's entity mapping over every entity that Home Assistant Core's own test
 * snapshots describe (hundreds of integrations, thousands of devices) and scores each answer against
 * expected.mjs, which decides only from the registry (domain, device class, unit, translation_key).
 *
 * Each entity is tried twice:
 *   - "as shipped": the entity id and friendly name the integration gives it, in English;
 *   - "renamed": the same entity after its owner renamed it ("Device 12"), which is also what a house in a
 *     language the migrator has no word lists for looks like.
 * An answer that differs between the two depends on the name.
 *
 * The scores are compared with baseline.json and the bench fails when any of them gets worse, or when an
 * entity that used to be right is now wrong. After an intended improvement, refresh the baseline with
 * `npm run bench -- --update` and commit it with the change.
 *
 * Usage: node tests/migrator-bench/bench.mjs [--update] [--verbose]
 */
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { expected } from "./expected.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "../..");
const UPDATE = process.argv.includes("--update");
const VERBOSE = process.argv.includes("--verbose");

/* ---------- load the migrator's decision functions without a browser ---------- */
function loadMigrator(withBms = false) {
  const src = readFileSync(join(ROOT, "src/cards/wow-migrator-card.js"), "utf8");
  const end = src.lastIndexOf("})();");
  if (end < 0) throw new Error("wow-migrator-card.js: closing of the IIFE not found");
  const code = `${src.slice(0, end)}globalThis.__wowMigBench = { mapEntity, analyse };\n${src.slice(end)}`;
  const ctx = {
    console,
    HTMLElement: class {},
    // every element counts as already defined, so the card registers nothing and never touches window
    customElements: { get: () => true, define() {} },
    __wowI18n: { t: (_tbl, _lg, k) => k, lang: () => "en", fmtLang: () => "en", haLang: () => "en" },
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  if (withBms) vm.runInContext(readFileSync(join(ROOT, "src/cards/wow-bms.js"), "utf8"), ctx, { filename: "wow-bms.js" });
  vm.runInContext(code, ctx, { filename: "wow-migrator-card.js" });
  return { ...ctx.__wowMigBench, bms: ctx.__wowBms };
}

/* ---------- the answer, as a comparable string ---------- */
function answer(m) {
  if (!m) return null;
  if (m.skip) return m.cat ? `skip:${m.cat}` : "skip";
  return m.low ? `${m.type}~low` : m.type;
}

function stateOf(e, id, name) {
  const attributes = { friendly_name: name };
  if (e.dc) attributes.device_class = e.dc;
  if (e.unit) attributes.unit_of_measurement = e.unit;
  // a plausible value: numeric sensors need a number for the temperature heuristic
  const state = e.domain === "sensor" ? "21" : e.domain === "binary_sensor" ? "off" : "on";
  return { entity_id: id, state, attributes };
}

function run() {
  const fixture = JSON.parse(gunzipSync(readFileSync(join(HERE, "ha-core-entities.json.gz"))).toString("utf8"));
  const { mapEntity } = loadMigrator();
  const rows = [];
  let n = 0;
  for (const d of fixture.devices) {
    for (const e of d.e) {
      n++;
      const ren = `${e.domain}.device_${n}`;
      // renaming changes the entity id and the name, never what the registry knows
      const reg = { platform: d.p, ...(e.key ? { translation_key: e.key } : {}), ...(e.cat ? { entity_category: e.cat } : {}) };
      const hass = {
        states: { [e.id]: stateOf(e, e.id, e.name || e.id), [ren]: stateOf(e, ren, `Device ${n}`) },
        entities: { [e.id]: { entity_id: e.id, ...reg }, [ren]: { entity_id: ren, ...reg } },
        devices: {},
      };
      const ok = expected(e);
      const a = answer(mapEntity(hass, e.id)), b = answer(mapEntity(hass, ren));
      rows.push({ p: d.p, e, ok, a, b });
    }
  }
  return { fixture, rows };
}

/* ---------- scores ---------- */
const pct = (x, t) => (t ? Math.round((1000 * x) / t) / 10 : 100);
function score(rows) {
  const scored = rows.filter((r) => r.ok);
  const right = (v) => scored.filter((r) => r.ok.includes(v === "a" ? r.a : r.b));
  // per expected WOW card (first acceptable answer), how many are found as shipped and once renamed
  const byCard = {};
  for (const r of scored) {
    const k = r.ok[0];
    if (!k) continue;
    const c = (byCard[k] ||= { total: 0, shipped: 0, renamed: 0 });
    c.total++;
    if (r.ok.includes(r.a)) c.shipped++;
    if (r.ok.includes(r.b)) c.renamed++;
  }
  return {
    entities: rows.length,
    scored: scored.length,
    right_shipped: right("a").length,
    right_renamed: right("b").length,
    name_dependent: rows.filter((r) => r.a !== r.b).length,
    wrong_card: scored.filter((r) => r.a && !r.a.startsWith("skip") && !r.ok.includes(r.a)).length,
    by_card: Object.fromEntries(Object.entries(byCard).sort()),
  };
}
const wrongIds = (rows) => rows.filter((r) => r.ok && !r.ok.includes(r.a)).map((r) => r.e.id);

function report(fixture, s, rows) {
  const L = [];
  L.push(`Migrator bench: Home Assistant Core ${fixture.source.tag}, ${s.entities} entities from ${new Set(rows.map((r) => r.p)).size} integrations`);
  L.push(`  right as shipped: ${s.right_shipped}/${s.scored} (${pct(s.right_shipped, s.scored)} %)`);
  L.push(`  right once renamed: ${s.right_renamed}/${s.scored} (${pct(s.right_renamed, s.scored)} %)`);
  L.push(`  answer depends on the name: ${s.name_dependent}`);
  L.push(`  wrong WOW card proposed: ${s.wrong_card}`);
  L.push("");
  L.push("  WOW card                     found  shipped  renamed");
  for (const [k, c] of Object.entries(s.by_card)) {
    L.push(`  ${k.padEnd(28)} ${String(c.total).padStart(5)}  ${`${pct(c.shipped, c.total)} %`.padStart(7)}  ${`${pct(c.renamed, c.total)} %`.padStart(7)}`);
  }
  return L.join("\n");
}

function misses(rows, limit = 40) {
  const groups = new Map();
  for (const r of rows.filter((x) => x.ok && (!x.ok.includes(x.a) || !x.ok.includes(x.b)))) {
    const k = `${r.e.domain} dc=${r.e.dc || "-"} unit=${r.e.unit || "-"} key=${r.e.key || "-"}: expected ${r.ok.map((x) => x ?? "none").join("|")}, shipped ${r.a ?? "none"}, renamed ${r.b ?? "none"}`;
    const g = groups.get(k) || { n: 0, ex: `${r.p} ${r.e.id}` };
    g.n++;
    groups.set(k, g);
  }
  return [...groups.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, limit).map(([k, g]) => `  ${String(g.n).padStart(4)}  ${k}  (e.g. ${g.ex})`).join("\n");
}

/* ---------- Battery Health in one click: real batteries must fill exactly their expected fields ---------- */
function batteries() {
  const { analyse, bms } = loadMigrator(true);
  const { batteries: list } = JSON.parse(readFileSync(join(HERE, "batteries.json"), "utf8"));
  const fails = [], lines = [];
  for (const b of list) {
    const hass = { states: {}, entities: {}, devices: { dev: { name: b.name } } };
    for (const [id, key, dc, unit] of b.entities) {
      const attributes = {};
      if (dc) attributes.device_class = dc;
      if (unit) attributes.unit_of_measurement = unit;
      hass.states[id] = { entity_id: id, state: "1", attributes };
      hass.entities[id] = { entity_id: id, platform: b.platform, device_id: "dev", ...(key ? { translation_key: key } : {}) };
    }
    const want = b.expected;
    const differs = (got) => [...new Set([...Object.keys(want), ...Object.keys(got)])].filter((k) => JSON.stringify(want[k]) !== JSON.stringify(got[k]));
    const diff = differs(bms.devices(hass)[0]?.cfg || {});
    // the migrator, given an entities card with three of the battery's sensors, proposes the whole battery
    const rows = [want.soh_entity, want.cell_voltage_min_entity, want.cell_voltage_max_entity];
    const m = analyse(hass, { type: "entities", title: "Battery", entities: rows });
    const mc = m?.cards?.[0] || {};
    const { type, name, ...mig } = mc;
    const mdiff = type === "custom:battery-health-wow-card" && name === "Battery" ? differs(mig) : ["type"];
    lines.push(`  ${b.name.padEnd(28)} editor ${Object.keys(want).length - diff.length}/${Object.keys(want).length} fields, migrator ${Object.keys(want).length - mdiff.length}/${Object.keys(want).length}${m?.low ? " (asks first)" : ""}`);
    if (diff.length) fails.push(`${b.name}: Battery Health fields differ (${diff.join(", ")})`);
    if (mdiff.length) fails.push(`${b.name}: the migrator's Battery Health differs (${mdiff.join(", ")})`);
  }
  return { fails, text: `Battery Health in one click (tests/migrator-bench/batteries.json):\n${lines.join("\n")}` };
}

const { fixture, rows } = run();
const bat = batteries();
const s = score(rows);
console.log(report(fixture, s, rows));
console.log(`\n${bat.text}`);
if (VERBOSE) console.log(`\nMost frequent misses:\n${misses(rows)}`);

const BASE = join(HERE, "baseline.json");
if (UPDATE && bat.fails.length) { console.error(`\n${bat.fails.join("\n")}`); process.exit(1); }
if (UPDATE) {
  writeFileSync(BASE, `${JSON.stringify({ source: fixture.source, score: s, wrong_as_shipped: wrongIds(rows).sort() }, null, 2)}\n`);
  console.log(`\nbaseline.json updated`);
  process.exit(0);
}
let base;
try { base = JSON.parse(readFileSync(BASE, "utf8")); }
catch { console.error("\nbaseline.json missing: run `npm run bench -- --update`"); process.exit(1); }
const fails = [...bat.fails];
if (base.source.tag !== fixture.source.tag) fails.push(`the fixture changed (${base.source.tag} -> ${fixture.source.tag}): review the scores and refresh the baseline`);
for (const k of ["right_shipped", "right_renamed"]) if (s[k] < base.score[k]) fails.push(`${k} went down: ${base.score[k]} -> ${s[k]}`);
for (const k of ["wrong_card", "name_dependent"]) if (s[k] > base.score[k]) fails.push(`${k} went up: ${base.score[k]} -> ${s[k]}`);
const before = new Set(base.wrong_as_shipped);
const newly = wrongIds(rows).filter((id) => !before.has(id));
if (newly.length) fails.push(`${newly.length} entities are now wrong, e.g. ${newly.slice(0, 5).join(", ")}`);
const better = ["right_shipped", "right_renamed"].some((k) => s[k] > base.score[k]) || ["wrong_card", "name_dependent"].some((k) => s[k] < base.score[k]);
if (fails.length) {
  console.error(`\nThe migrator got worse:\n- ${fails.join("\n- ")}\nRun with --verbose to see the misses.`);
  process.exit(1);
}
console.log(better ? "\nBetter than the baseline: refresh it with `npm run bench -- --update`." : "\nSame as the baseline.");
