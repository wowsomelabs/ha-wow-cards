/*
 * Trinquete de seguridad.
 *
 * Cada innerHTML / insertAdjacentHTML con datos es un sitio donde, si un día falta
 * escapar algo, el nombre de una entidad podría ejecutar código. No podemos quitarlos
 * todos de golpe, pero sí impedir que aparezcan nuevos:
 *
 *   - Si un archivo tiene MÁS que en security-baseline.json → falla.
 *   - Si tiene MENOS → falla también, pidiendo bajar el número del baseline
 *     (así lo ganado no se pierde). `--update` lo baja automáticamente.
 *   - Una tarjeta nueva entra con 0.
 *
 * Uso: node scripts/security-ratchet.mjs [--update]
 */
import { ESLint } from "eslint";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname, basename } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BASE = join(ROOT, "security-baseline.json");
const update = process.argv.includes("--update");

const eslint = new ESLint({ cwd: ROOT });
const results = await eslint.lintFiles(["src/cards/*.js", "src/loader/*.js"]);
const now = {};
for (const r of results) {
  now[basename(r.filePath)] = r.messages.filter((m) => m.ruleId?.startsWith("no-unsanitized/")).length;
}
const base = existsSync(BASE) ? JSON.parse(readFileSync(BASE, "utf8")) : {};
const rows = [];
let fail = false;
for (const [f, n] of Object.entries(now).sort()) {
  const b = base[f] ?? 0;
  let status = "=";
  if (n > b) { status = `▲ +${n - b} NUEVO`; fail = true; }
  else if (n < b) { status = `▼ -${b - n} mejora`; if (!update) fail = true; }
  rows.push(`${String(n).padStart(4)} / ${String(b).padEnd(4)} ${status.padEnd(14)} ${f}`);
}
console.log(" hoy / tope  estado         archivo\n" + rows.join("\n"));
const total = Object.values(now).reduce((a, b) => a + b, 0);
console.log(`Total: ${total} sitios con HTML dinámico.`);

if (update) {
  writeFileSync(BASE, JSON.stringify(Object.fromEntries(Object.entries(now).sort()), null, 2) + "\n");
  console.log("security-baseline.json actualizado.");
} else if (fail) {
  console.error(
    "\nEl número de sitios con HTML dinámico ha cambiado.\n" +
    "  ▲ Si ha subido: usa textContent, o escapa con la función común y marca la línea con\n" +
    "    // eslint-disable-next-line no-unsanitized/property -- escapado con wowEsc\n" +
    "  ▼ Si ha bajado: ¡bien! Ejecuta `node scripts/security-ratchet.mjs --update` y sube el baseline.",
  );
  process.exit(1);
}
