/*
 * Compila la colección en dist/:
 *   wow-cards.js            el cargador (el único recurso que se añade a Home Assistant)
 *   wow-cards-all.js        alternativa que carga todo de golpe
 *   wow-<id>.<hash>.js      un archivo por familia de tarjetas, minificado
 *   manifest.json           qué hay en cada archivo (lo usan las pruebas y el control de peso)
 *
 * Los nombres llevan la huella del contenido: si un archivo cambia, cambia su nombre,
 * así que ningún navegador ni la app se queda con una versión vieja en caché.
 *
 * Uso: node scripts/build.mjs          (compila)
 *      node scripts/build.mjs --check  (compila en memoria y falla si dist/ no coincide)
 */
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { transform } from "esbuild";
import { CARDS } from "../src/cards.config.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIST = join(ROOT, "dist");
const CHECK = process.argv.includes("--check");
const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
const VERSION = process.env.WOW_VERSION || pkg.version;
const REPO = (pkg.repository?.url || "").replace(/^git\+/, "").replace(/\.git$/, "");

const hash = (s) => createHash("sha256").update(s).digest("hex").slice(0, 10);
const out = new Map();

const chunks = {};
for (const c of CARDS) {
  const src = readFileSync(join(ROOT, "src/cards", c.file), "utf8");
  const { code } = await transform(src, {
    loader: "js",
    format: "esm",
    minify: true,
    keepNames: true, // algunas tarjetas usan el nombre de sus clases
    target: "es2020",
    legalComments: "none",
    charset: "utf8",
  });
  const file = `wow-${c.id}.${hash(code)}.js`;
  out.set(file, `/* WOW Cards ${VERSION} · ${c.file} · MIT */\n${code}`);
  chunks[c.id] = { file, source: c.file, tags: c.tags, deps: c.deps };
}

const manifest = {
  version: VERSION,
  docs: REPO ? `${REPO}#` : "",
  chunks,
  cards: CARDS.flatMap((c) => c.cards),
};

const loaderSrc = readFileSync(join(ROOT, "src/loader/wow-cards.js"), "utf8")
  .replace("__WOW_VERSION__", VERSION)
  .replace("const MANIFEST = __WOW_MANIFEST__;", "const MANIFEST = " + JSON.stringify({ docs: manifest.docs, chunks: Object.fromEntries(Object.entries(chunks).map(([k, v]) => [k, { file: v.file, tags: v.tags, deps: v.deps }])), cards: manifest.cards }) + ";");
const loader = (await transform(loaderSrc, { loader: "js", format: "esm", minify: true, target: "es2020", legalComments: "inline" })).code;
out.set("wow-cards.js", `/* WOW Cards ${VERSION} · ${REPO || "ha-wow-cards"} · MIT */\n${loader}`);
out.set("wow-cards-all.js", `/* WOW Cards ${VERSION} · carga todas las tarjetas de golpe · MIT */\nimport "./wow-cards.js";\nawait globalThis.__wowLoader.loadAll();\n`);
out.set("manifest.json", JSON.stringify(manifest, null, 2) + "\n");

if (CHECK) {
  const have = existsSync(DIST) ? readdirSync(DIST).filter((f) => f !== ".gitkeep") : [];
  const want = [...out.keys()];
  const stale = want.filter((f) => !have.includes(f) || readFileSync(join(DIST, f), "utf8") !== out.get(f));
  const extra = have.filter((f) => !out.has(f));
  if (stale.length || extra.length) {
    console.error("dist/ no coincide con el código fuente.");
    if (stale.length) console.error("  Distintos o que faltan:", stale.join(", "));
    if (extra.length) console.error("  Sobran:", extra.join(", "));
    console.error("Ejecuta `npm run build` y sube dist/.");
    process.exit(1);
  }
  console.log(`dist/ al día (v${VERSION}).`);
} else {
  rmSync(DIST, { recursive: true, force: true });
  mkdirSync(DIST, { recursive: true });
  for (const [f, s] of out) writeFileSync(join(DIST, f), s);
  const kb = (s) => (Buffer.byteLength(s) / 1024).toFixed(0).padStart(5) + " KB";
  for (const [f, s] of out) console.log(kb(s), f);
  console.log(`WOW Cards v${VERSION}: ${CARDS.length} archivos, ${manifest.cards.length} tarjetas.`);
}
