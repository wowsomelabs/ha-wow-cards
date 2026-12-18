/*
 * Builds the migrator bench fixture from Home Assistant Core's test snapshots.
 *
 * Home Assistant Core keeps, for most integrations, syrupy snapshots (`tests/components/<name>/snapshots/*.ambr`)
 * with every entity the integration creates: its registry entry (platform, translation_key, device class, unit)
 * and its state (friendly name, attributes). Those are real devices described by their own integrations, in
 * English, which makes them a good stand-in for "houses we do not know".
 *
 * Only the fields the migrator reads are kept. The snapshots are Apache-2.0 licensed; the fixture records the
 * source tag so it can be regenerated and attributed.
 *
 * Usage: node scripts/bench/extract-ha-snapshots.mjs <path to a home-assistant/core checkout> <tag>
 */
import { readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const [core, tag] = process.argv.slice(2);
if (!core || !tag) { console.error("usage: extract-ha-snapshots.mjs <core checkout> <tag>"); process.exit(2); }
const OUT = join(dirname(fileURLToPath(import.meta.url)), "../../tests/migrator-bench/ha-core-entities.json.gz");

// Domains the migrator can turn into a WOW card today or in the roadmap.
const DOMAINS = new Set(["sensor", "binary_sensor", "switch", "light", "climate", "cover", "fan", "lock", "water_heater",
  "weather", "alarm_control_panel", "humidifier", "siren", "scene", "valve", "vacuum", "lawn_mower", "media_player", "button"]);

// `<Enum.MEMBER: 'value'>` -> value, `'value'` -> value, `None` -> null
const val = (s) => {
  if (s === undefined) return null;
  s = s.trim().replace(/,$/, "");
  if (s === "None" || s === "<ANY>") return null;
  const m = /^<[^:]+: '(.*)'>$/.exec(s) || /^'(.*)'$/.exec(s) || /^"(.*)"$/.exec(s);
  return m ? m[1] : s;
};
const field = (block, key) => { const m = new RegExp(`^    '${key}': (.*)$`, "m").exec(block); return m ? val(m[1]) : null; };
const attr = (block, key) => { const m = new RegExp(`'${key}'>?: (.*)$`, "m").exec(block); return m ? val(m[1]) : null; };

const comp = join(core, "tests/components");
const devices = new Map();
let files = 0;
for (const integ of readdirSync(comp).sort()) {
  const dir = join(comp, integ, "snapshots");
  if (!existsSync(dir)) continue;
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".ambr")).sort()) {
    const text = readFileSync(join(dir, f), "utf8");
    if (!text.includes("EntityRegistryEntrySnapshot")) continue;
    files++;
    const blocks = text.split(/^# ---$/m);
    const states = new Map();
    for (const b of blocks) {
      const n = /^# name: (.*)-state\]$/m.exec(b);
      if (n && b.includes("StateSnapshot(")) states.set(n[1], b);
    }
    for (const b of blocks) {
      const n = /^# name: (.*)-entry\]$/m.exec(b);
      if (!n || !b.includes("EntityRegistryEntrySnapshot(")) continue;
      const domain = field(b, "domain"), id = field(b, "entity_id");
      if (!DOMAINS.has(domain) || !id) continue;
      if (field(b, "disabled_by")) continue; // disabled by default: never on a dashboard
      const st = states.get(n[1]);
      const platform = field(b, "platform");
      const devRaw = (/^ {4}'device_id': (.*)$/m.exec(b) || [])[1] || "";
      // group by the device identifiers within one test case; entities without a device stand alone
      const param = (/\[([^\]]*)\]\[/.exec(n[1]) || [])[1] || "";
      const dev = /DeviceEntry/.test(devRaw) ? `${platform}|${f}|${param}|${devRaw}` : `${platform}|${id}`;
      const e = {
        domain, id, key: field(b, "translation_key"),
        dc: (st && attr(st, "device_class")) || field(b, "original_device_class") || field(b, "device_class"),
        unit: (st && attr(st, "unit_of_measurement")) || field(b, "unit_of_measurement"),
        name: (st && attr(st, "friendly_name")) || field(b, "original_name"),
        cat: field(b, "entity_category"),
      };
      for (const k of Object.keys(e)) if (e[k] === null) delete e[k];
      if (!devices.has(dev)) devices.set(dev, { platform, entities: new Map() });
      devices.get(dev).entities.set(id, e);
    }
  }
}
// identical devices (the same model in several test cases) are kept once
const seen = new Set(), out = [];
for (const d of devices.values()) {
  const ents = [...d.entities.values()].sort((a, b) => a.id.localeCompare(b.id));
  const sig = d.platform + JSON.stringify(ents);
  if (seen.has(sig)) continue;
  seen.add(sig);
  out.push({ p: d.platform, e: ents });
}
out.sort((a, b) => a.p.localeCompare(b.p) || a.e[0].id.localeCompare(b.e[0].id));
const n = out.reduce((s, d) => s + d.e.length, 0);
writeFileSync(OUT, gzipSync(JSON.stringify({
  source: { repo: "home-assistant/core", tag, license: "Apache-2.0", path: "tests/components/*/snapshots/*.ambr" },
  devices: out,
}) + "\n", { level: 9 }));
console.log(`${files} snapshot files -> ${out.length} devices, ${n} entities, ${new Set(out.map((d) => d.p)).size} integrations`);
