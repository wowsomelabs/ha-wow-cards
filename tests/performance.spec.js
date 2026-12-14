import { test, expect } from "@playwright/test";
import { ALL_CARDS, openCard, known } from "./helpers.js";

/*
 * Batería: CPU de la página medida con el protocolo de Chrome.
 *   reposo   nada cambia durante 5 s                                  → como mucho 3 ms de CPU por segundo
 *   tormenta 10 actualizaciones/s de una entidad AJENA a la tarjeta  → como mucho 5 ms/s
 * (Una tarjeta bien hecha no hace nada si no cambia nada suyo.)
 * El objetivo del plan de endurecimiento es 2 y 3 ms/s; aquí hay algo de margen porque
 * las máquinas de GitHub son compartidas y miden con ruido, y la propia «tormenta» del
 * banco de pruebas gasta ~1,5 ms/s. Se pueden ajustar con WOW_IDLE_MS y WOW_STORM_MS.
 */
const IDLE = Number(process.env.WOW_IDLE_MS || 3);
const STORM = Number(process.env.WOW_STORM_MS || 5);
const WINDOW = 5000;

async function cpu(page, cdp, during) {
  const get = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
  const a = await get();
  if (during) await during();
  await page.waitForTimeout(WINDOW);
  const z = await get();
  return ((z.TaskDuration - a.TaskDuration) * 1000) / (WINDOW / 1000);
}

for (const { type } of ALL_CARDS) {
  test(`${type} · CPU en reposo y en tormenta`, async ({ page }, info) => {
    known(test, `perf:${type}`);
    await page.setViewportSize({ width: 520, height: 760 });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Performance.enable");
    await openCard(page, { card: type });
    await page.waitForTimeout(2500); // deja terminar las animaciones de entrada

    const idle = await cpu(page, cdp);
    const storm = await cpu(page, cdp, () => page.evaluate(() => window.storm()));
    info.annotations.push({ type: "cpu", description: `reposo ${idle.toFixed(1)} ms/s · tormenta ${storm.toFixed(1)} ms/s` });
    console.log(`CPU ${type.padEnd(26)} reposo ${idle.toFixed(1).padStart(6)} ms/s   tormenta ${storm.toFixed(1).padStart(6)} ms/s`);
    expect.soft(idle, `reposo ${idle.toFixed(1)} ms/s (tope ${IDLE})`).toBeLessThanOrEqual(IDLE);
    expect.soft(storm, `tormenta ${storm.toFixed(1)} ms/s (tope ${STORM})`).toBeLessThanOrEqual(STORM);
  });
}
