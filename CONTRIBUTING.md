# Contributing

Thanks for helping. A few minutes of setup and you're ready.

## Setup

```bash
make install
make check         # build, lint, security ratchet, language check, size budget and browser tests
make               # every recipe: test-ha (real Home Assistant), new-card, pr…
```

`make serve` serves the test page at http://localhost:8767/tests/harness/index.html?c=door-wow-card&theme=light
(change `c` to any card, `theme` to `dark` or `light`).

## Layout

| Path | What |
|---|---|
| `src/cards/*.js` | One file per card family. Plain JavaScript, no dependencies |
| `src/cards.config.mjs` | Which file defines which cards, and what each needs to load first. **Add new cards here** |
| `src/loader/wow-cards.js` | The tiny loader every dashboard downloads |
| `scripts/` | Build, size budget, security ratchet, language check, test server and the `make` helpers |
| `tests/` | Playwright tests (loader, render, security, performance) and the real Home Assistant smoke test |
| `dist/` | Build output. **Never edit by hand**: the release workflow builds and commits it |

## Rules every card follows

1. **Escape by default.** Anything from Home Assistant or the user's config (names, states, attributes, ids) goes in with `textContent`, or escaped before `innerHTML` **and in attributes**. The security ratchet fails if HTML-from-data grows. `tests/security.spec.js` tries fixed payloads in every entity name, and `tests/fuzz.security.spec.js` uses [fast-check](https://fast-check.dev) to try random names built around HTML, attribute and URL breakers; a failure prints the seed, and `FUZZ_SEED=<seed>` replays it (`FUZZ_RUNS` tries more names).
2. **Battery budget.** At rest a card uses ≤ 3 ms of CPU per second in CI, with no infinite decorative animations. Animate only `transform` and `opacity`.
3. **Clean lifecycle.** Pause off-screen and on hidden tabs, clear timers in `disconnectedCallback`, respect *reduce motion*.
4. **Redraw only when your own entities change.**
5. **Never patch another card from the inside.**
6. **Friendly errors.** No uncaught exception reaches the console in normal use.
7. **Light and dark theme**, keyboard and screen-reader accessible: `tests/a11y.spec.js` runs axe on every card in both themes and on the view a tap opens, and fails on serious or critical violations.

## Code style

- **English everywhere**: comments, identifiers, script output, test names, workflows and documentation. `npm run lang` checks it. User-facing card strings belong in each card's translation tables.
- Comments explain *why*, not *what*, in an impersonal tone. Usage instructions go in `make help` or the docs, not in comments.
- No dead code, commented-out code or `TODO`s without an issue.
- Scripts start with a short header stating their purpose and usage, and fail fast (`set -euo pipefail`, shared helpers in `scripts/ops/lib.sh`).

## Translations

- Cards follow Home Assistant's language (or the card's `language` option) and fall back to English. Every visible string, including editor labels, helpers, options, errors and the card picker description, lives in the card's translation table with at least `en`, `es` and `ca`.
- `src/cards/wow-core.js` provides the helpers (`lang`, `t`, `dur`, `ago`, currency) and the strings shared by every card; cards load it through `deps: ["core"]`.
- Configuration values are English (`door_type: sliding`). When one is renamed, the old value keeps working through an alias map.
- `tests/i18n.spec.js` renders every card, its fullscreen views and its editor in English and fails on Spanish text. A new card must pass it from its first PR. Views that a double tap or a long press does not reach (a button, a header, a multi-step flow) are opened by an entry in `EXTRA_VIEWS`. `make i18n` repeats it in Catalan, German, Dutch and Chinese, as CI does.

## Tests

Every new feature, card or option comes with tests in the same PR, and every bug fix with a test that fails without the fix. The suites live in `tests/` (loader, render, security, performance, i18n and accessibility) and run on every PR; a PR is only merged with green CI. Run them with `make check`, or `make test` to include the CPU budgets.

## Commits and releases

Use [Conventional Commits](https://www.conventionalcommits.org/) in PR titles:
`feat: …` (new feature, minor release), `fix: …` (bug fix, patch release), `perf: …`, `docs: …`, `chore: …`.
`fix(security): …` for security fixes. Add `!` (`feat!: …`) for breaking changes.

Versions follow [Semantic Versioning](https://semver.org/): Release Please derives the next version from the commit types and turns them into a release PR with the changelog. Merging it publishes the release, and security fixes are listed in its notes.

## Known issues

`tests/known-issues.json` lists tests that fail today because of a known, tracked problem. They don't block CI.
When you fix one, its test starts passing and Playwright reports it as "expected to fail but passed": remove it
from the list in the same PR. That way a fixed problem can never come back.
