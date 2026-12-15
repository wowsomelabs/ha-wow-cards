import { test, expect } from "@playwright/test";
import { ALL_CARDS, openCard, known } from "./helpers.js";

/*
 * Battery: page CPU time measured through the Chrome DevTools Protocol.
 *   idle   nothing changes for 5 s                                → at most 3 ms of CPU per second
 *   storm  10 updates/s of an entity the card does not use        → at most 5 ms/s
 * A well-behaved card does no work unless its own inputs change.
 * The target is 2 and 3 ms/s; the limits leave headroom because shared CI runners are noisy and
 * the harness storm itself costs ~1.5 ms/s. Override with WOW_IDLE_MS and WOW_STORM_MS.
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
  test(`${type} · CPU idle and storm`, async ({ page }, info) => {
    known(test, `perf:${type}`);
    await page.setViewportSize({ width: 520, height: 760 });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Performance.enable");
    await openCard(page, { card: type });
    await page.waitForTimeout(2500); // let entry animations finish

    const idle = await cpu(page, cdp);
    const storm = await cpu(page, cdp, () => page.evaluate(() => window.storm()));
    info.annotations.push({ type: "cpu", description: `idle ${idle.toFixed(1)} ms/s · storm ${storm.toFixed(1)} ms/s` });
    console.log(`CPU ${type.padEnd(26)} idle ${idle.toFixed(1).padStart(6)} ms/s   storm ${storm.toFixed(1).padStart(6)} ms/s`);
    expect.soft(idle, `idle ${idle.toFixed(1)} ms/s (max ${IDLE})`).toBeLessThanOrEqual(IDLE);
    expect.soft(storm, `storm ${storm.toFixed(1)} ms/s (max ${STORM})`).toBeLessThanOrEqual(STORM);
  });
}
