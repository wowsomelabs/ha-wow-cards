/*
 * Scaffolds a new card: make new-card NAME=plant
 *
 * Creates src/cards/<name>-wow-card.js from a template that already follows the repository
 * rules (escaping, idle CPU budget, lifecycle, light/dark theme, config form without Home
 * Assistant internals) and registers it everywhere it is needed: the collection map, the
 * browser tests, the real Home Assistant smoke test, the size budget and the README.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const raw = (process.argv[2] || "").toLowerCase().trim();
if (!/^[a-z][a-z0-9]{1,20}$/.test(raw)) {
  console.error("NAME must be one lowercase word without hyphens (e.g. plant, garden, vacuum).");
  process.exit(1);
}
const id = raw;
const tag = `${id}-wow-card`;
const file = `${tag}.js`;
const Cap = id[0].toUpperCase() + id.slice(1);
const cls = `${Cap}WowCard`;
const P = id.slice(0, 3).toUpperCase(); // prefix for the module-level constants
const path = (p) => join(ROOT, p);
const edit = (p, fn) => writeFileSync(path(p), fn(readFileSync(path(p), "utf8")));
if (existsSync(path(`src/cards/${file}`))) { console.error(`src/cards/${file} already exists`); process.exit(1); }

/* 1. The card */
writeFileSync(path(`src/cards/${file}`), `/*
 * ${Cap} WOW Card
 * WOW moment: TODO, describe it in one sentence before designing the card.
 *
 * Repository rules (CONTRIBUTING.md): escape everything that comes from Home Assistant, no
 * decorative infinite animations, pause when off-screen, re-render only when own data changes.
 * Every visible string lives in ${P}_I18N (en · es · ca); shared ones come from wow-core.js.
 */
const ${P}_VERSION = "0.1.0";
const ${P}_WI = globalThis.__wowI18n; // from wow-core.js (deps: ["core"])
const ${P}_SHV = globalThis.__wowSheet; // the fullscreen view a tap opens, from wow-sheet.js (deps: ["sheet"])
const ${P}_I18N = {
  en: { l_entity: "Entity", err_entity: "Select an entity for this card.", not_found: "Entity not found: {id}", card_desc: "TODO: one sentence on what it solves" },
  es: { l_entity: "Entidad", err_entity: "Elige una entidad para esta tarjeta.", not_found: "No encuentro la entidad {id}", card_desc: "TODO" }, // lang-allow
  ca: { l_entity: "Entitat", err_entity: "Tria una entitat per a aquesta targeta.", not_found: "No trobo l'entitat {id}", card_desc: "TODO" }, // lang-allow
};
const ${P}_T = (lg, k, v) => ${P}_WI.t(${P}_I18N, lg, k, v);
const ${P}_ESC = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const ${P}_REDUCED = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

class ${cls} extends HTMLElement {
  /* Visual editor built with the standard Home Assistant config form (no frontend internals). */
  static getConfigForm() {
    return {
      schema: [
        { name: "entity", required: true, selector: { entity: {} } },
        { name: "name", selector: { text: {} } },
        { name: "tap_action", selector: ${P}_SHV.tapSel(${P}_WI.haLang()) },
        { name: "theme", selector: { select: { mode: "dropdown", options: ["auto", "light", "dark"].map((v) => ({ value: v, label: ${P}_T(${P}_WI.haLang(), v === "auto" ? "o_auto_theme" : \`o_\${v}\`) })) } } },
        { name: "language", selector: { select: { mode: "dropdown", options: [{ value: "auto", label: ${P}_T(${P}_WI.haLang(), "o_auto_lang") }, ...["en", "es", "ca"].map((v) => ({ value: v, label: ${P}_WI.NAMES[v] }))] } } },
        { name: "animations", selector: { boolean: {} } },
      ],
      computeLabel: (s) => ${P}_T(${P}_WI.haLang(), \`l_\${s.name}\`),
    };
  }

  static getStubConfig(hass) {
    const entity = Object.keys(hass?.states || {}).find((e) => e.startsWith("sensor.")) || "";
    return { entity };
  }

  setConfig(config) {
    if (!config?.entity) throw new Error(${P}_T(${P}_WI.lang(this._hass, config), "err_entity"));
    this._config = { theme: "auto", animations: true, ...config };
    this._key = null;
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    const st = hass.states[this._config?.entity];
    // Re-render only when the inputs of this card change: state, name, theme or language.
    const key = [st?.state, st?.last_updated, st?.attributes?.friendly_name, hass.themes?.darkMode, hass.locale?.language].join("|");
    if (key === this._key) return;
    const changed = this._key !== null && this._prev !== st?.state;
    this._key = key;
    this._prev = st?.state;
    this._render(changed);
  }

  getCardSize() { return 2; }
  getGridOptions() { return { columns: 6, rows: 2, min_columns: 3, min_rows: 1 }; }

  connectedCallback() {
    // Pause animations while the card is off-screen.
    this._io = new IntersectionObserver(([e]) => this.toggleAttribute("offscreen", !e.isIntersecting));
    this._io.observe(this);
  }

  disconnectedCallback() {
    this._io?.disconnect();
    clearTimeout(this._flashTimer);
  }

  _dark() {
    const t = this._config.theme;
    return t === "dark" || (t === "auto" && !!this._hass?.themes?.darkMode);
  }

  _t(k, v) { return ${P}_T(${P}_WI.lang(this._hass, this._config), k, v); }

  _render(changed = false) {
    if (!this._config || !this._hass) return;
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" }).innerHTML = \`
        <style>
          :host { display: block; }
          ha-card { display: flex; align-items: center; gap: 12px; height: 100%; box-sizing: border-box; padding: 12px 16px;
                    cursor: pointer; transition: background-color .25s ease; }
          :host([dark]) ha-card { --wow-fg: #f1f5f9; --wow-soft: #94a3b8; }
          ha-card { --wow-fg: #0f172a; --wow-soft: #64748b; color: var(--wow-fg); }
          .name { font-size: 14px; color: var(--wow-soft); }
          .value { font-size: 28px; font-weight: 600; letter-spacing: -.02em; }
          .flash { animation: flash .3s ease-out; }
          @keyframes flash { from { transform: scale(1.06); opacity: .6; } to { transform: none; opacity: 1; } }
          :host([offscreen]) *, :host([still]) * { animation: none !important; transition: none !important; }
          ha-card:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 2px; }
        </style>
        <ha-card tabindex="0" role="button">
          <div><div class="name"></div><div class="value"></div></div>
        </ha-card>\`;
      this._card = this.shadowRoot.querySelector("ha-card");
      // Every card opens its fullscreen view on a tap (tap_action: more-info or none to change it).
      ${P}_SHV.bind(this, this._card);
    }
    this.toggleAttribute("dark", this._dark());
    this.toggleAttribute("still", !this._config.animations || ${P}_REDUCED());

    const st = this._hass.states[this._config.entity];
    const $ = (s) => this.shadowRoot.querySelector(s);
    // Home Assistant data is always written with textContent (use ${P}_ESC only when HTML is unavoidable).
    $(".name").textContent = this._config.name || st?.attributes?.friendly_name || this._config.entity;
    const value = $(".value");
    if (!st) value.textContent = this._t("not_found", { id: this._config.entity });
    else if (st.state === "unavailable" || st.state === "unknown") value.textContent = this._t("unavailable");
    else value.textContent = this._hass.formatEntityState ? this._hass.formatEntityState(st) : st.state;
    $("ha-card").setAttribute("aria-label", \`\${$(".name").textContent}: \${value.textContent}\`);

    if (changed) {
      value.classList.remove("flash");
      void value.offsetWidth;
      value.classList.add("flash");
      clearTimeout(this._flashTimer);
      this._flashTimer = setTimeout(() => value.classList.remove("flash"), 320);
    }
    this._sheetView?.refresh();
  }

  /* The fullscreen view: TODO, what this card's history tells (stats, comparisons, a sentence on top). */
  _sheet() {
    const $ = (s) => this.shadowRoot.querySelector(s), id = this._config.entity;
    return {
      name: $(".name").textContent, rgb: "255,122,0", light: !this._dark(), big: $(".value").textContent, unit: "", chips: [],
      ranges: ["24h", "7d", "30d"], range: "24h", entity: id,
      build: async (k, t0, t1) => {
        const S = ${P}_SHV, pts = (await S.hist(this._hass, [id], t0, t1))[id].filter((p) => p.v !== null);
        if (pts.length < 2) return [S.empty(${P}_WI.lang(this._hass, this._config))];
        return [S.box($(".name").textContent, S.line({ t0, t1, series: [{ pts: pts.map((p) => [p.t, p.v]), rgb: "255,122,0", area: true }] }))];
      },
    };
  }
}

if (!customElements.get("${tag}")) {
  customElements.define("${tag}", ${cls});
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "${tag}", name: "${Cap} WOW Card", description: ${P}_T(${P}_WI.haLang(), "card_desc"), preview: true });
  console.info(\`%c ${Cap.toUpperCase()}-WOW-CARD %c v\${${P}_VERSION} \`, "background:#FF7A00;color:#fff;border-radius:3px 0 0 3px;padding:2px 4px", "background:#0f172a;color:#fff;border-radius:0 3px 3px 0;padding:2px 4px");
}
// Kept available for cards that need to build HTML from data.
void ${P}_ESC;
`);

/* 2. Collection map */
edit("src/cards.config.mjs", (s) => {
  const entry = `  {
    id: "${id}",
    file: "${file}",
    tags: ["${tag}"],
    deps: ["sheet", "core"],
    cards: [{ type: "${tag}", name: "${Cap} WOW Card", description: "TODO: one sentence on what it solves" }],
  },
`;
  const at = s.lastIndexOf("];");
  return s.slice(0, at) + entry + s.slice(at);
});

/* 3. Browser tests and real Home Assistant smoke test */
edit("tests/harness/hass-mock.js", (s) => s.replace(/(\n};\s*)$/, `\n  "${tag}": { entity: "sensor.t" },$1`));
edit("tests/ha-smoke/smoke.mjs", (s) => s.replace(/( {2}"wow-migrator-card": \{\},\n)/, `$1  "${tag}": { entity: "sensor.living_room_temperature" },\n`));

/* 4. Size budget (provisional; tighten it with make baselines) */
edit("size-budget.json", (s) => JSON.stringify({ ...JSON.parse(s), [id]: 25 }, null, 2) + "\n");

/* 5. README */
edit("README.md", (s) =>
  s
    .replace(/(\| <img src="docs\/images\/migrator\.gif"[^\n]*\n)/, `$1| <img src="docs/images/${id}.gif" width="200"> | [\`${tag}\`](#${tag}) | TODO: what it shows |\n`)
    .replace(/(\n## Quality you can check)/, `\n### ${tag}\n\n| Option | Default | Description |\n|---|---|---|\n| \`entity\` | required | TODO: which entity |\n| \`name\` | entity name | Title |\n$1`),
);

console.log(`✓ Created src/cards/${file} and registered it (collection map, tests, smoke test, size budget, README).
Next steps:
  1. Describe the WOW moment at the top of the file and build the card, and its fullscreen view in _sheet().
  2. make check     (everything must pass)
  3. make test-ha   (see it in a real Home Assistant instance)
  4. make pr MSG="feat: add ${id} card"`);
