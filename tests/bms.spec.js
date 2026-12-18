import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { openCard } from "./helpers.js";

/* Battery Health in one click, with the real batteries of tests/migrator-bench/batteries.json. */
const { batteries } = JSON.parse(readFileSync(new URL("./migrator-bench/batteries.json", import.meta.url), "utf8"));
const JK = batteries.find((b) => b.name === "jk-bms-victron-mqtt");
const GX = batteries.find((b) => b.name === "victron-gx-modbus");

/* Adds the batteries to the page's hass, as Home Assistant's registries would give them. */
const addBatteries = (page, list) => page.evaluate((list) => {
  const h = window.__hass;
  h.entities = { ...h.entities };
  h.devices = { ...h.devices };
  for (const b of list) {
    h.devices[b.name] = { id: b.name, name: b.label, manufacturer: b.model.split(" ")[0], model: b.model };
    for (const [id, key, dc, unit] of b.entities) {
      const attributes = { friendly_name: id };
      if (dc) attributes.device_class = dc;
      if (unit) attributes.unit_of_measurement = unit;
      h.states[id] = { entity_id: id, state: dc === "enum" ? "ok" : "3.3", attributes, last_changed: new Date().toISOString(), last_updated: new Date().toISOString() };
      h.entities[id] = { entity_id: id, platform: b.platform, device_id: b.name, ...(key ? { translation_key: key } : {}) };
    }
  }
}, list);

const openEditor = (page) => page.evaluate(async () => {
  const C = customElements.get(window.__card.localName), ed = await C.getConfigElement();
  ed.hass = window.__hass;
  ed.setConfig(window.__card._config);
  window.__changed = [];
  ed.addEventListener("config-changed", (e) => window.__changed.push(e.detail.config));
  document.body.prepend(ed);
});
const pick = (page) => page.locator(".wow-bh-pick");

test.describe("battery health · in one click", () => {
  test("the editor offers each battery and fills in every field from it", async ({ page }) => {
    await openCard(page, { card: "battery-health-wow-card", lang: "en" });
    await addBatteries(page, [{ ...JK, label: "Pack" }, { ...GX, label: "Battery" }]);
    await page.evaluate(() => window.__card.setConfig({ ...window.__card._config, name: "Home battery", chemistry: "lfp" }));
    await openEditor(page);
    await expect(pick(page)).toContainText("Fill in every field from your battery:");
    // as many fields each; the one whose integration names its sensors goes first
    await expect(pick(page).locator("button")).toHaveText(["Pack · 26 fields", "Battery · 26 fields"]);
    await pick(page).locator("button").first().click();
    await expect(pick(page).locator("[role=status]")).toHaveText("Filled in 26 fields from Pack. Check them below.");
    const cfg = await page.evaluate(() => window.__changed.at(-1));
    for (const [k, v] of Object.entries(JK.expected)) expect(cfg[k], k).toEqual(v);
    // what is not a sensor stays as it was
    expect(cfg.name).toBe("Home battery");
    expect(cfg.chemistry).toBe("lfp");
    expect(cfg.soc_entity).not.toBe("sensor.soc");
  });

  test("no battery in Home Assistant, no buttons", async ({ page }) => {
    await openCard(page, { card: "battery-health-wow-card", lang: "en" });
    await openEditor(page);
    await expect(page.locator(".wow-set-link")).toHaveCount(1);
    await expect(pick(page)).toHaveCount(0);
  });

  test("a new card starts with the battery Home Assistant has", async ({ page }) => {
    await openCard(page, { card: "battery-health-wow-card", lang: "en" });
    await addBatteries(page, [{ ...JK, label: "Pack" }]);
    const stub = await page.evaluate(() => customElements.get("battery-health-wow-card").getStubConfig(window.__hass));
    expect(stub).toEqual(JK.expected);
  });

  test("the buttons speak the editor's language and pass axe", async ({ page }) => {
    await openCard(page, { card: "battery-health-wow-card", lang: "es" });
    await addBatteries(page, [{ ...JK, label: "Pack" }]);
    await openEditor(page);
    await expect(pick(page)).toContainText("Rellena todos los campos con tu batería:"); // lang-allow
    await expect(pick(page).locator("button")).toHaveText("Pack · 26 campos"); // lang-allow
    // the colours Home Assistant's default dark theme gives every editor
    await page.evaluate(() => Object.entries({ "--primary-color": "#03a9f4", "--secondary-text-color": "#9b9b9b", "--rgb-primary-color": "3,169,244" }).forEach(([k, v]) => document.body.style.setProperty(k, v)));
    const r = await new AxeBuilder({ page }).include(".wow-bh-pick").analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.help} ${v.nodes.map((n) => n.failureSummary + n.html).join(" | ")}`)).toEqual([]);
  });
});
