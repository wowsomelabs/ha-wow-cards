import { test, expect } from "@playwright/test";
import { openCard } from "./helpers.js";

/* Two covers side by side on a phone: each gets about 178 px, and its buttons must still be easy to hit. */
test("cover card · on half a phone the buttons are wide enough and nothing is cut", async ({ page }) => {
  await openCard(page, { card: "cover-wow-card", lang: "en" });
  const at = (state, current_position) => page.evaluate(async ([state, current_position]) => {
    const c = window.__card, h = window.__hass, I = "cover.v";
    Object.assign(document.getElementById("slot").style, { width: "178px", height: "120px" });
    c.style.height = "100%";
    c.hass = { ...h, states: { ...h.states, [I]: { ...h.states[I], state, attributes: { ...h.states[I].attributes, friendly_name: "Living blind", current_position } } } };
    await new Promise((r) => setTimeout(r, 400));
    const card = c.shadowRoot.querySelector("ha-card").getBoundingClientRect();
    return {
      buttons: [...c.shadowRoot.querySelectorAll(".ctl .b")].filter((b) => b.getClientRects().length).map((b) => [b.classList[1], b.getBoundingClientRect().width >= 40]),
      cut: [".name", ".stl"].filter((q) => { const e = c.shadowRoot.querySelector(q); return e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > card.right; }),
    };
  }, [state, current_position]);
  expect(await at("open", 70)).toEqual({ buttons: [["open", true], ["close", true]], cut: [] });
  expect(await at("opening", 40)).toEqual({ buttons: [["stop", true]], cut: [] });
});
