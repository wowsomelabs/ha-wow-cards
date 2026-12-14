# Security policy

WOW Cards run inside your Home Assistant dashboard, so we take security seriously.

## Reporting a problem

Please **don't open a public issue**. Report it privately via
[GitHub security advisories](https://github.com/YOUR_GITHUB_USER/ha-wow-cards/security/advisories/new).
You'll get an answer within 7 days. Once it's fixed we publish a release and credit you, if you want.

## Supported versions

Only the latest stable release gets fixes. The Marketplace offers updates automatically in **Settings → Updates**.

## What we check on every change

- Every card is rendered with entity names that try to inject code (HTML tags, double and single quotes), including the fullscreen views.
- ESLint security rules and GitHub CodeQL. The number of places that build HTML from data is tracked in `security-baseline.json` and can only go down.
- `npm audit` on the build tools (the cards themselves have no runtime dependencies).
- Release files are built by GitHub Actions from the tagged source, checked to match a clean build, and signed with build provenance.

The cards only talk to your own Home Assistant. They load no external scripts, fonts or trackers.
