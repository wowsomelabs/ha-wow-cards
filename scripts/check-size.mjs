/*
 * Presupuesto de peso (comprimido con gzip, que es lo que viaja por la red).
 *
 * - El cargador (wow-cards.js) se descarga en TODOS los paneles: tope fijo y pequeño.
 * - Cada familia de tarjetas tiene su tope en size-budget.json. Crecer un poco por una
 *   función nueva es normal: se sube el tope a conciencia en el mismo cambio, y la
 *   revisión lo ve.
 *
 * Uso: node scripts/check-size.mjs [--update]   (--update fija los topes en lo actual + 8 %)
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIST = join(ROOT, "dist");
const BUDGET = join(ROOT, "size-budget.json");
const LOADER_MAX_KB = 6;

if (!existsSync(join(DIST, "manifest.json"))) {
  console.error("No hay dist/: ejecuta `npm run build` primero.");
  process.exit(1);
}
const manifest = JSON.parse(readFileSync(join(DIST, "manifest.json"), "utf8"));
const gz = (f) => gzipSync(readFileSync(join(DIST, f)), { level: 9 }).length / 1024;
const budget = existsSync(BUDGET) ? JSON.parse(readFileSync(BUDGET, "utf8")) : {};
const update = process.argv.includes("--update");

let fail = false;
const loader = gz("wow-cards.js");
const lines = [`${loader.toFixed(1).padStart(7)} KB  tope ${String(LOADER_MAX_KB).padStart(4)} KB  ${loader > LOADER_MAX_KB ? "✗" : "✓"}  wow-cards.js (se carga en todos los paneles)`];
if (loader > LOADER_MAX_KB) fail = true;
let total = 0;
const next = {};
for (const [id, c] of Object.entries(manifest.chunks)) {
  const kb = gz(c.file);
  total += kb;
  next[id] = Math.ceil(kb * 1.08);
  const max = budget[id];
  const ok = max === undefined ? !update && false : kb <= max;
  if (!update && !ok) fail = true;
  lines.push(`${kb.toFixed(1).padStart(7)} KB  tope ${String(max ?? "—").padStart(4)} KB  ${ok || update ? "✓" : "✗"}  ${c.file}`);
}
console.log(lines.join("\n"));
console.log(`Todo junto: ${total.toFixed(0)} KB gzip. Un panel típico descarga el cargador y 2–4 archivos.`);

if (update) {
  writeFileSync(BUDGET, JSON.stringify(next, null, 2) + "\n");
  console.log("size-budget.json actualizado.");
} else if (fail) {
  console.error("\nAlgún archivo supera su presupuesto de peso. Si el aumento está justificado, ejecuta\n`node scripts/check-size.mjs --update` y explica el porqué en el cambio.");
  process.exit(1);
}
