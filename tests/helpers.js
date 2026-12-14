import { readFileSync } from "node:fs";
import { CARDS } from "../src/cards.config.mjs";

/* Todas las tarjetas públicas de la colección, con el archivo que las contiene. */
export const ALL_CARDS = CARDS.flatMap((f) => f.cards.map((c) => ({ type: c.type, file: f.file, id: f.id })));

/*
 * Problemas conocidos (tests/known-issues.json): pruebas que HOY fallan por algo ya
 * apuntado en el plan de endurecimiento. Se marcan como «se espera que falle»:
 *   - no bloquean la pipeline mientras sigan fallando;
 *   - en cuanto alguien lo arregla, la prueba pasa, Playwright avisa de que ya no falla
 *     y obliga a quitarla de la lista. Así lo arreglado no puede volver a romperse.
 */
const KNOWN = JSON.parse(readFileSync(new URL("./known-issues.json", import.meta.url), "utf8"));
export function known(test, key) {
  const why = KNOWN[key];
  if (why) test.fail(true, `Problema conocido: ${why}`);
}

export async function openCard(page, { card, mode = "plain", theme = "dark" }) {
  await page.goto(`/tests/harness/index.html?c=${card}&m=${mode}&theme=${theme}`);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 20_000 });
  await page.waitForTimeout(600);
}

/* Toca el centro de la tarjeta (abre la pantalla completa en casi todas). */
export async function tapCard(page) {
  const box = await page.locator("#slot > *").boundingBox();
  if (box && box.width > 0 && box.height > 0) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(900);
}
