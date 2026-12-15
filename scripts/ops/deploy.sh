#!/usr/bin/env bash
# Prueba lo que tienes en local en TU Home Assistant, antes de cualquier beta.
# Sobrescribe la copia instalada por el Marketplace; «Volver a descargar» en el Marketplace
# (o la siguiente actualización) la deja como estaba.
#   make deploy HA=root@homeassistant.local          (complemento SSH)
#   make deploy HA=/Volumes/config                   (carpeta compartida por Samba)
source "$(dirname "$0")/lib.sh"
HA="${1:-${WOW_HA:-}}"
[[ -n "$HA" ]] || die 'Dime dónde: make deploy HA=root@homeassistant.local (o una carpeta montada). Puedes fijarlo con export WOW_HA=…'
DIR="${WOW_HA_DIR:-www/community/ha-wow-cards}"
if [[ "$HA" == *:* || "$HA" == *@* ]]; then
  host=${HA%%:*}
  base=$(ssh "$host" 'for d in /homeassistant /config; do [ -f $d/configuration.yaml ] && echo $d && break; done') || die "No puedo entrar por SSH en $host"
  [[ -n "$base" ]] || die "No encuentro la configuración de Home Assistant en $host"
  ssh "$host" "mkdir -p '$base/$DIR'"
  rsync -a --delete --include='*.js' --exclude='*' dist/ "$host:$base/$DIR/"
else
  [[ -f "$HA/configuration.yaml" ]] || die "$HA no parece la carpeta de configuración de Home Assistant"
  mkdir -p "$HA/$DIR"; rm -f "$HA/$DIR"/*.js "$HA/$DIR"/*.gz; cp dist/*.js "$HA/$DIR/"
fi
ok "Versión en desarrollo copiada en $DIR"
cat <<TXT
  Recarga el navegador (en la app: Ajustes de la app → Depuración → Restablecer caché del frontend).
  ${D}Si nunca instalaste desde el Marketplace, añade una vez el recurso /local/community/ha-wow-cards/wow-cards.js (módulo).${N}
  ${D}Para volver a la versión publicada: Marketplace → WOW Cards → ⋮ → Volver a descargar.${N}
TXT
