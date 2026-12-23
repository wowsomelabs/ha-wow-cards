# Images for the README

`make images` records them from the test harness: one GIF per card (4 s, 400 px wide, dark theme), plus `hero.gif`
for the top of the README. Each recording changes the card's data on the way (the lamp switches off and on, the blind
lowers, the alarm arms…), because the cards only move when their data changes.

`make moments` records the two that need more than one card: `wave.gif` (arming seals the home) and `rewind.gif` (the
car's fullscreen view goes back in time).

Run it again after a visible change to a card, and commit the GIFs it updates. `make images ONLY="light hero"` records
only some of them; the names and the data stories live in `scripts/ops/readme-images.mjs`.
