/*
 * Builds the collection into dist/:
 *   wow-cards.js            the loader (the only resource added to Home Assistant)
 *   wow-cards-all.js        alternative entry point that loads every card eagerly
 *   wow-<id>.<hash>.js      one minified bundle per card family
 *   wow-icon.png            the icon of the messages sent to phones (its name never changes)
 *   manifest.json           bundle contents (used by the tests and the size budget)
 *
 * Bundle names include a content hash, so a changed file always gets a new URL and no browser
 * or companion app keeps a stale cached copy.
 *
 * Usage: node scripts/build.mjs          (build)
 *        node scripts/build.mjs --check  (build in memory and fail if dist/ differs)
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
    keepNames: true, // some cards rely on their class names at runtime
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
  badges: CARDS.flatMap((c) => c.badges || []),
};

const loaderSrc = readFileSync(join(ROOT, "src/loader/wow-cards.js"), "utf8")
  .replace("__WOW_VERSION__", VERSION)
  .replace("const MANIFEST = __WOW_MANIFEST__;", "const MANIFEST = " + JSON.stringify({ docs: manifest.docs, chunks: Object.fromEntries(Object.entries(chunks).map(([k, v]) => [k, { file: v.file, tags: v.tags, deps: v.deps }])), cards: manifest.cards, badges: manifest.badges }) + ";");
const loader = (await transform(loaderSrc, { loader: "js", format: "esm", minify: true, target: "es2020", legalComments: "inline" })).code;
out.set("wow-cards.js", `/* WOW Cards ${VERSION} · ${REPO || "ha-wow-cards"} · MIT */\n${loader}`);
out.set("wow-cards-all.js", `/* WOW Cards ${VERSION} · eager loader for every card · MIT */\nimport "./wow-cards.js";\nawait globalThis.__wowLoader.loadAll();\n`);
out.set("wow-icon.png", readFileSync(join(ROOT, "src/assets/wow-icon.png")));
out.set("manifest.json", JSON.stringify(manifest, null, 2) + "\n");

if (CHECK) {
  const have = existsSync(DIST) ? readdirSync(DIST).filter((f) => f !== ".gitkeep") : [];
  const want = [...out.keys()];
  const stale = want.filter((f) => !have.includes(f) || !readFileSync(join(DIST, f)).equals(Buffer.from(out.get(f))));
  const extra = have.filter((f) => !out.has(f));
  if (stale.length || extra.length) {
    console.error("dist/ does not match the source.");
    if (stale.length) console.error("  Changed or missing:", stale.join(", "));
    if (extra.length) console.error("  Unexpected:", extra.join(", "));
    console.error("Run `npm run build` and commit dist/.");
    process.exit(1);
  }
  console.log(`dist/ is up to date (v${VERSION}).`);
} else {
  rmSync(DIST, { recursive: true, force: true });
  mkdirSync(DIST, { recursive: true });
  for (const [f, s] of out) writeFileSync(join(DIST, f), s);
  const kb = (s) => (Buffer.byteLength(s) / 1024).toFixed(0).padStart(5) + " KB";
  for (const [f, s] of out) console.log(kb(s), f);
  console.log(`WOW Cards v${VERSION}: ${CARDS.length} bundles, ${manifest.cards.length} cards.`);
}
