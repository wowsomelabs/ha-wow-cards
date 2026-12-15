/*
 * Language check: the repository is written in English.
 *
 * Fails when Spanish text appears in tracked files, so that comments, script output, test names,
 * workflows and documentation stay in English. User-facing card strings are not checked: in
 * src/cards only comments are inspected, because translations live in each card's tables.
 *
 * A line that must contain non-English text on purpose (fixture data, a translation key, a
 * literal Home Assistant value) can be exempted with a trailing `lang-allow` marker.
 *
 * Usage: node scripts/check-language.mjs
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

// Accented letters and inverted punctuation, plus frequent Spanish function words.
const SPANISH = /[áéíóúñÁÉÍÓÚÑ¿¡]|\b(los|las|que|para|con|una|del|por|pero|como|cuando|tus?|tarjetas?|pruebas?|analizar|analisis|comprobar|publicar)\b/i;

const IGNORED = [/^dist\//, /^package-lock\.json$/, /^CHANGELOG\.md$/, /^docs\/images\//, /^scripts\/check-language\.mjs$/];
const CARD_SOURCE = /^src\/(cards|loader)\/.+\.js$/;
const TEXT = /\.(m?js|sh|ya?ml|md|json|html)$|^Makefile$|^\.(editorconfig|gitattributes|gitignore)$|(^|\/)CODEOWNERS$/;

/* Comment text of a JavaScript line: block-comment lines and trailing line comments. */
function jsComment(line, state) {
  let out = "";
  let rest = line;
  if (state.inBlock) {
    const end = rest.indexOf("*/");
    if (end === -1) return { text: rest, inBlock: true };
    out += rest.slice(0, end);
    rest = rest.slice(end + 2);
  }
  const block = rest.indexOf("/*");
  const lineComment = rest.search(/(^|[\s;,(){}])\/\/(?!\/)/);
  if (lineComment !== -1 && (block === -1 || lineComment < block)) return { text: out + rest.slice(lineComment), inBlock: false };
  if (block !== -1) {
    const end = rest.indexOf("*/", block + 2);
    if (end === -1) return { text: out + rest.slice(block), inBlock: true };
    return { text: out + rest.slice(block, end), inBlock: false };
  }
  return { text: out, inBlock: false };
}

const files = execFileSync("git", ["ls-files"], { cwd: ROOT, encoding: "utf8" })
  .split("\n")
  .filter((f) => f && TEXT.test(f) && !IGNORED.some((re) => re.test(f)));

const hits = [];
for (const file of files) {
  const lines = readFileSync(join(ROOT, file), "utf8").split("\n");
  let state = { inBlock: false };
  lines.forEach((line, i) => {
    let text = line;
    if (CARD_SOURCE.test(file)) {
      const r = jsComment(line, state);
      state = { inBlock: r.inBlock };
      text = r.text;
    }
    if (!text || /lang-allow/.test(line)) return;
    if (SPANISH.test(text)) hits.push(`${file}:${i + 1}: ${line.trim().slice(0, 110)}`);
  });
}

if (hits.length) {
  console.error(hits.join("\n"));
  console.error(`\n✗ ${hits.length} line(s) not in English. Translate them, or mark deliberate exceptions with "lang-allow".`);
  process.exit(1);
}
console.log(`✓ Language check passed (${files.length} files)`);
