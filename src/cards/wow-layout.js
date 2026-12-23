/*
 * WOW layout · the formats of the cards whose height follows their content (loaded through
 * `deps: ["layout"]`): a row, a compact card, a medium one, a wide one and the full card, so each
 * fits the dashboards people build.
 *
 * globalThis.__wowLayout
 *   of(config)      the format to draw: the explicit `layout`, or on «auto» the size given on a
 *                   sections dashboard (grid_options): 1 row → row, 2 → compact (wide across the
 *                   section), 3 → medium; anywhere else, the full card.
 *   grid(config)    getGridOptions() for that layout. ROWS: rows of each fixed format.
 *   opts(lang)      [value, label] pairs for the editor's select; help(lang) its helper line.
 *   A format per device (layout_phone…) comes with wow-device.js: DV.card(Card) and DV.form(form, schema, lang).
 *   CSS             the rules every format shares, for the card's stylesheet.
 */
(() => {
  const WI = globalThis.__wowI18n; // from wow-core.js
  const I18N = {
    en: { o_row: "Row · 6 × 1", o_compact: "Compact · 6 × 2", o_tile: "Medium · 6 × 3", o_wide: "Wide · 12 × 2", o_full: "Full · as tall as it needs", help: "On automatic it takes the format that fits the size you give it on the dashboard." },
    es: { o_row: "Fila · 6 × 1", o_compact: "Compacto · 6 × 2", o_tile: "Mediano · 6 × 3", o_wide: "Ancho · 12 × 2", o_full: "Completo · tan alto como necesite", help: "En automático toma el formato que cabe en el tamaño que le des en el panel." },
    ca: { o_row: "Fila · 6 × 1", o_compact: "Compacte · 6 × 2", o_tile: "Mitjà · 6 × 3", o_wide: "Ample · 12 × 2", o_full: "Complet · tan alt com calgui", help: "En automàtic pren el format que cap a la mida que li donis al tauler." },
    de: { o_row: "Zeile · 6 × 1", o_compact: "Kompakt · 6 × 2", o_tile: "Mittel · 6 × 3", o_wide: "Breit · 12 × 2", o_full: "Voll · so hoch wie nötig", help: "Automatisch nimmt sie das Format, das in die Größe passt, die du ihr im Dashboard gibst.", l_layout: "Format", o_auto_size: "Automatisch (passt sich der Größe an)" },
    nl: { o_row: "Rij · 6 × 1", o_compact: "Compact · 6 × 2", o_tile: "Middel · 6 × 3", o_wide: "Breed · 12 × 2", o_full: "Volledig · zo hoog als nodig", help: "Automatisch kiest ze het formaat dat past in de grootte die je haar op het dashboard geeft.", l_layout: "Indeling", o_auto_size: "Automatisch (past zich aan de grootte aan)" },
    "zh-Hans": { o_row: "单行 · 6 × 1", o_compact: "紧凑 · 6 × 2", o_tile: "中等 · 6 × 3", o_wide: "宽 · 12 × 2", o_full: "完整 · 按需高度", help: "自动时，它会选择适合你在仪表板上给它的大小的格式。", l_layout: "布局", o_auto_size: "自动（适应大小）" },
  };
  const T = (lg, k) => WI.t(I18N, lg, k);
  const ROWS = { row: 1, compact: 2, wide: 2, tile: 3 };
  const of = (c) => {
    const L = c?.layout;
    if (ROWS[L] || L === "full") return L;
    const r = c?.grid_options?.rows, col = c?.grid_options?.columns;
    if (typeof r !== "number") return "full";
    return r <= 1 ? "row" : r === 2 ? (col === "full" || col >= 9 ? "wide" : "compact") : r === 3 ? "tile" : "full";
  };
  const grid = (c) => { const L = c?.layout, r = ROWS[L]; return { columns: r && L !== "wide" ? 6 : 12, rows: r ?? "auto", min_columns: 3, min_rows: 1 }; };
  const opts = (lg) => [["auto", T(lg, "o_auto_size")], ...["row", "compact", "tile", "wide", "full"].map((k) => [k, T(lg, `o_${k}`)])];
  const label = (lg) => T(lg, "l_layout");
  const help = (lg) => T(lg, "help");
  // What every format shares: a fixed-height card whose content is centred.
  const CSS = ".f-row .in,.f-compact .in,.f-tile .in,.f-wide .in{height:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:center;padding:10px 12px}.f-row .in{flex-direction:row;align-items:center;gap:10px;padding:6px 12px}.f-row .hd{flex:1;min-width:0;min-height:0;gap:10px}" +
    // the round icon of the cards that have one (meter, water, safety)
    ".f-compact .hi,.f-tile .hi,.f-wide .hi{width:36px;height:36px;border-radius:12px}.f-row .hi{width:32px;height:32px;border-radius:10px}.f-row .hi .ico{width:18px;height:18px}";
  globalThis.__wowLayout = { of, grid, opts, label, help, ROWS, CSS };
})();
