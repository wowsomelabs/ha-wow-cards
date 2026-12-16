# Security policy

WOW Cards run inside your Home Assistant dashboard, so we take security seriously.

## Reporting a problem

Please **don't open a public issue**. Report it privately via
[GitHub security advisories](https://github.com/wowsomelabs/ha-wow-cards/security/advisories/new).
Include the card, its configuration and the steps or entity names that trigger the problem.

## What happens next

| When | What |
|---|---|
| Within 7 days | We confirm we received the report and tell you whether we can reproduce it. |
| Within 30 days | A fixed release is published, or we explain why it needs longer and agree on a date with you. |
| At release | We publish a GitHub security advisory describing the problem and the fixed version, and credit you if you want. |

Please keep the details private until the fixed release is out, or until 90 days after your report, whichever comes first.

## Scope

In scope: anything in this repository that runs in a Home Assistant dashboard, such as code injection through entity names, states, attributes or card configuration, data sent anywhere other than your own Home Assistant, or a card that freezes the dashboard.
Out of scope: Home Assistant itself, the Marketplace (HACS) and other custom cards; report those to their own projects.

## Supported versions

Only the latest stable release gets fixes. The Marketplace offers updates automatically in **Settings → Updates**.

## What we check on every change

- Every card is rendered with entity names that try to inject code (HTML tags, double and single quotes), including the fullscreen views.
- ESLint security rules and GitHub CodeQL. The number of places that build HTML from data is tracked in `security-baseline.json` and can only go down.
- `npm audit` on the build tools (the cards themselves have no runtime dependencies).
- Release files are built by GitHub Actions from the tagged source, checked to match a clean build, and signed with build provenance.

The cards only talk to your own Home Assistant. They load no external scripts, fonts or trackers.
