#!/usr/bin/env bash
# Packs dist/ as the release archive the Home Assistant Marketplace installs.
#
# The Marketplace downloads every asset of a release and extracts only a ZIP named after the
# "filename" in hacs.json (wow-cards.js -> wow-cards.zip) with that file at its root. Under any
# other name it saves the ZIP as it is, finds no wow-cards.js and refuses the install.
#
# Prints the archive name. Usage: scripts/ops/pack-release.sh (after npm run build)
set -euo pipefail
cd "$(dirname "$0")/../.."

resource="$(node -p 'require("./hacs.json").filename')"
[[ "$resource" == *.js ]] || { echo "hacs.json filename must be a .js file, got: $resource" >&2; exit 1; }
[[ -f "dist/$resource" ]] || { echo "dist/$resource is missing: run npm run build first" >&2; exit 1; }
archive="${resource%.js}.zip"

rm -f "$archive"
(cd dist && zip -q -9 -r "../$archive" . -x manifest.json)
grep -qx "$resource" < <(unzip -Z1 "$archive") || { echo "$archive has no $resource at its root" >&2; exit 1; }
echo "$archive"
