import { test, expect } from "@playwright/test";
import { ALL_CARDS, openCard, tapCard, known } from "./helpers.js";

/*
 * Inyección: todas las entidades se llaman como un ataque. Si alguna parte de la tarjeta
 * (o su pantalla completa, que se abre tocándola) pinta el nombre sin escapar, el código
 * del ataque se ejecuta y apunta la tarjeta en window.__x.
 */
for (const { type } of ALL_CARDS) {
  for (const mode of ["tag", "attr", "attr1"]) {
    test(`${type} · ataque ${mode}`, async ({ page }) => {
      known(test, `security:${mode}:${type}`);
      await openCard(page, { card: type, mode });
      await tapCard(page);
      // Mueve el foco por la página: los ataques con onfocus/autofocus se disparan así.
      for (let i = 0; i < 6; i++) await page.keyboard.press("Tab");
      await page.waitForTimeout(300);
      const hits = await page.evaluate(() => window.__x);
      expect(hits, "el nombre de una entidad ha ejecutado código").toEqual([]);
    });
  }
}
