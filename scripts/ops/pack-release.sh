#!/usr/bin/env bash
# Collects in release-assets/ every file a release must carry to be installable everywhere.
#
# As soon as a release has assets, the Marketplace and HACS download those and ignore dist/:
#   - Home Assistant 2026.12 and newer extract the ZIP named after the "filename" in hacs.json
#     (wow-cards.js -> wow-cards.zip) with that file at its root.
#   - Home Assistant 2026.11 and HACS never extract it. They save each asset as it is, so every
#     .js file, and the icon of the messages, has to be there on its own too. Without them the install is refused with
#     "The installed content has no wow-cards.js".
# tests/ha-smoke/marketplace.mjs installs these files through a real Marketplace.
#
# Usage: scripts/ops/pack-release.sh (after npm run build)
set -euo pipefail
cd "$(dirname "$0")/../.."

out=release-assets
resource="$(node -p 'require("./hacs.json").filename')"
[[ "$resource" == *.js ]] || { echo "hacs.json filename must be a .js file, got: $resource" >&2; exit 1; }
[[ -f "dist/$resource" ]] || { echo "dist/$resource is missing: run npm run build first" >&2; exit 1; }
archive="${resource%.js}.zip"

rm -rf "$out"
mkdir "$out"
cp dist/*.js dist/*.png "$out/"
(cd dist && zip -q -9 -r "../$out/$archive" . -x manifest.json)
grep -qx "$resource" < <(unzip -Z1 "$out/$archive") || { echo "$archive has no $resource at its root" >&2; exit 1; }
echo "$out: $(find "$out" -type f | wc -l | tr -d ' ') files"
