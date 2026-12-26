#!/usr/bin/env bash
# Copies the development build into a Home Assistant instance for manual testing before a beta.
# It overwrites the copy installed by the Marketplace; "Redownload" in the Marketplace, or the next
# update, restores the published version.
#
# Usage:
#   make deploy HA=root@homeassistant.local   # over SSH (Advanced SSH & Web Terminal add-on)
#   make deploy HA=/Volumes/config            # mounted config share (Samba add-on)
# WOW_HA sets a default target; WOW_HA_DIR overrides the destination inside the config folder.
source "$(dirname "$0")/lib.sh"
HA="${1:-${WOW_HA:-}}"
[[ -n "$HA" ]] || die 'Missing target: make deploy HA=root@homeassistant.local (or a mounted config folder). Set a default with WOW_HA.'
DIR="${WOW_HA_DIR:-www/community/ha-wow-cards}"

if [[ "$HA" == *:* || "$HA" == *@* ]]; then
  host=${HA%%:*}
  base=$(ssh "$host" 'for d in /homeassistant /config; do [ -f "$d/configuration.yaml" ] && echo "$d" && break; done') \
    || die "Cannot connect to $host over SSH"
  [[ -n "$base" ]] || die "No Home Assistant configuration found on $host"
  # shellcheck disable=SC2029  # both paths are resolved locally on purpose
  ssh "$host" "mkdir -p '$base/$DIR'"
  rsync -a --delete --include='*.js' --include='*.png' --exclude='*' dist/ "$host:$base/$DIR/"
else
  [[ -f "$HA/configuration.yaml" ]] || die "$HA is not a Home Assistant configuration folder"
  mkdir -p "$HA/$DIR"
  rm -f "$HA/$DIR"/*.js "$HA/$DIR"/*.gz
  cp dist/*.{js,png} "$HA/$DIR/"
fi
ok "Development build copied to $DIR"
cat <<TXT
  Reload the browser (companion app: App settings → Debugging → Reset frontend cache).
  ${D}Without a Marketplace install, add the resource /local/community/ha-wow-cards/wow-cards.js (JavaScript module) once.${N}
  ${D}To restore the published version: Marketplace → WOW Cards → ⋮ → Redownload.${N}
TXT
