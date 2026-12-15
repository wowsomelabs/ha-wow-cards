/*
 * make new-card NAME=plant
 *
 * Crea src/cards/plant-wow-card.js desde una plantilla que ya cumple las reglas del repo
 * (escapado, batería, ciclo de vida, tema claro/oscuro, editor sin partes internas de HA)
 * y la registra en todos los sitios: mapa de la colección, pruebas, prueba en HA real,
 * presupuesto de peso y README. Después: make check.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const raw = (process.argv[2] || "").toLowerCase().trim();
if (!/^[a-z][a-z0-9]{1,20}$/.test(raw)) {
  console.error("El nombre: una palabra en minúsculas, sin guiones (p. ej. plant, garden, vacuum).");
  process.exit(1);
}
const id = raw;
const tag = `${id}-wow-card`;
const file = `${tag}.js`;
const Cap = id[0].toUpperCase() + id.slice(1);
const cls = `${Cap}WowCard`;
const P = id.slice(0, 3).toUpperCase(); // prefijo de las constantes del archivo
const path = (p) => join(ROOT, p);
const edit = (p, fn) => writeFileSync(path(p), fn(readFileSync(path(p), "utf8")));
if (existsSync(path(`src/cards/${file}`))) { console.error(`Ya existe src/cards/${file}`); process.exit(1); }

/* ───────── 1. La tarjeta ───────── */
writeFileSync(path(`src/cards/${file}`), `/*
 * ${Cap} WOW Card
 * Momento WOW: (descríbelo en una frase antes de empezar a dibujar)
 *
 * Reglas del repo (CONTRIBUTING.md): escapar todo lo que venga de HA, sin animaciones
 * infinitas decorativas, pausar fuera de pantalla, redibujar solo si cambia lo nuestro.
 */
const ${P}_VERSION = "0.1.0";
const ${P}_ESC = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const ${P}_REDUCED = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

class ${cls} extends HTMLElement {
  /* Editor visual con el formulario estándar de Home Assistant (sin partes internas). */
  static getConfigForm() {
    return {
      schema: [
        { name: "entity", required: true, selector: { entity: {} } },
        { name: "name", selector: { text: {} } },
        { name: "theme", selector: { select: { mode: "dropdown", options: ["auto", "light", "dark"] } } },
        { name: "animations", selector: { boolean: {} } },
      ],
      computeLabel: (s) => ({ entity: "Entidad", name: "Nombre", theme: "Tema", animations: "Animaciones" })[s.name],
    };
  }

  static getStubConfig(hass) {
    const entity = Object.keys(hass?.states || {}).find((e) => e.startsWith("sensor.")) || "";
    return { entity };
  }

  setConfig(config) {
    if (!config?.entity) throw new Error("Elige una entidad para la tarjeta.");
    this._config = { theme: "auto", animations: true, ...config };
    this._key = null;
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    const st = hass.states[this._config?.entity];
    // Solo redibuja si cambia algo nuestro (estado, nombre, tema o idioma).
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
    // Pausa las animaciones cuando la tarjeta no se ve.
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
      const card = this.shadowRoot.querySelector("ha-card");
      const open = () => this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: this._config.entity } }));
      card.addEventListener("click", open);
      card.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
    }
    this.toggleAttribute("dark", this._dark());
    this.toggleAttribute("still", !this._config.animations || ${P}_REDUCED());

    const st = this._hass.states[this._config.entity];
    const $ = (s) => this.shadowRoot.querySelector(s);
    // Datos de Home Assistant: SIEMPRE con textContent (o ${P}_ESC si de verdad hace falta HTML).
    $(".name").textContent = this._config.name || st?.attributes?.friendly_name || this._config.entity;
    const value = $(".value");
    if (!st) value.textContent = "No encuentro " + this._config.entity;
    else if (st.state === "unavailable" || st.state === "unknown") value.textContent = "Sin señal";
    else value.textContent = this._hass.formatEntityState ? this._hass.formatEntityState(st) : st.state;
    $("ha-card").setAttribute("aria-label", \`\${$(".name").textContent}: \${value.textContent}\`);

    if (changed) {
      value.classList.remove("flash");
      void value.offsetWidth;
      value.classList.add("flash");
      clearTimeout(this._flashTimer);
      this._flashTimer = setTimeout(() => value.classList.remove("flash"), 320);
    }
  }
}

if (!customElements.get("${tag}")) {
  customElements.define("${tag}", ${cls});
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "${tag}", name: "${Cap} WOW Card", description: "(una frase: qué resuelve)", preview: true });
  console.info(\`%c ${Cap.toUpperCase()}-WOW-CARD %c v\${${P}_VERSION} \`, "background:#FF7A00;color:#fff;border-radius:3px 0 0 3px;padding:2px 4px", "background:#0f172a;color:#fff;border-radius:0 3px 3px 0;padding:2px 4px");
}
// El escapado queda a mano para cuando haga falta HTML con datos.
void ${P}_ESC;
`);

/* ───────── 2. Registro en el mapa de la colección ───────── */
edit("src/cards.config.mjs", (s) => {
  const entry = `  {
    id: "${id}",
    file: "${file}",
    tags: ["${tag}"],
    deps: [],
    cards: [{ type: "${tag}", name: "${Cap} WOW Card", description: "(una frase: qué resuelve)" }],
  },
`;
  const at = s.lastIndexOf("];");
  return s.slice(0, at) + entry + s.slice(at);
});

/* ───────── 3. Pruebas y prueba en HA real ───────── */
edit("tests/harness/hass-mock.js", (s) => s.replace(/(\n};\s*)$/, `\n  "${tag}": { entity: "sensor.t" },$1`));
edit("tests/ha-smoke/smoke.mjs", (s) => s.replace(/( {2}"wow-migrator-card": \{\},\n)/, `$1  "${tag}": { entity: "sensor.temperatura_salon" },\n`));

/* ───────── 4. Presupuesto de peso (provisional, ajústalo con make baselines) ───────── */
edit("size-budget.json", (s) => JSON.stringify({ ...JSON.parse(s), [id]: 25 }, null, 2) + "\n");

/* ───────── 5. README ───────── */
edit("README.md", (s) =>
  s
    .replace(/(\| <img src="docs\/images\/migrator\.gif"[^\n]*\n)/, `$1| <img src="docs/images/${id}.gif" width="200"> | [\`${tag}\`](#${tag}) | (qué muestra) |\n`)
    .replace(/(\n## Quality you can check)/, `\n### ${tag}\n\n| Option | Default | Description |\n|---|---|---|\n| \`entity\` | required | (qué entidad) |\n| \`name\` | entity name | Title |\n$1`),
);

console.log(`✓ src/cards/${file} creada y registrada (mapa, pruebas, HA real, peso y README).
Siguiente:
  1. Escribe el momento WOW arriba del archivo y dibuja la tarjeta.
  2. make check            (debe salir todo en verde)
  3. make test-ha          (verla en un Home Assistant de verdad)
  4. Su demo como artefacto privado (instrucción del proyecto).
  5. make pr MSG="feat: ${Cap} WOW Card"`);
