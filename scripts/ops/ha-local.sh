#!/usr/bin/env bash
# Home Assistant de verdad en tu máquina, con entidades de prueba y un panel con las 19 tarjetas.
# Usa Docker si lo hay; si no, lo instala con Python (uv). Lo deja abierto en http://localhost:8123
# (usuario wow / contraseña wowcards). STOP=1 lo cierra al acabar. HA_VERSION=beta para la beta (Docker).
source "$(dirname "$0")/lib.sh"
ROOT=$PWD/.ha-local
VERSION=${HA_VERSION:-stable}
stop() {
  docker rm -f wow-ha >/dev/null 2>&1 || true
  [[ -f $ROOT/hass.pid ]] && kill "$(cat "$ROOT/hass.pid")" 2>/dev/null || true
  rm -f "$ROOT/hass.pid"
}
stop
rm -rf "$ROOT/config"; mkdir -p "$ROOT/config/www"
cp tests/ha-smoke/config/configuration.yaml "$ROOT/config/"
cp dist/*.js "$ROOT/config/www/"

step "Arrancando Home Assistant ($VERSION)"
if docker info >/dev/null 2>&1; then
  docker run -d --name wow-ha -p 8123:8123 -v "$ROOT/config:/config" -e TZ=Europe/Madrid \
    "ghcr.io/home-assistant/home-assistant:$VERSION" >/dev/null
  ok "Docker"
elif command -v uv >/dev/null; then
  [[ "$VERSION" == stable ]] || warn "Sin Docker solo hay versión estable"
  if [[ ! -x $ROOT/venv/bin/hass ]]; then
    echo "  ${D}Instalando Home Assistant con Python (solo la primera vez, unos minutos)…${N}"
    uv venv -q --python 3.14 "$ROOT/venv" 2>/dev/null || uv venv -q --python 3.13 "$ROOT/venv"
    VIRTUAL_ENV=$ROOT/venv uv pip install -q homeassistant
  fi
  nohup "$ROOT/venv/bin/hass" -c "$ROOT/config" >"$ROOT/ha.log" 2>&1 &
  echo $! >"$ROOT/hass.pid"
  ok "Python (registro en .ha-local/ha.log)"
else
  die "Necesito Docker o uv (https://docs.astral.sh/uv/)"
fi

step "Cargando las tarjetas"
HA_PASSWORD=wowcards node tests/ha-smoke/smoke.mjs || { err "Algo ha fallado; captura en ha-smoke.png"; [[ "${STOP:-}" == 1 ]] && stop; exit 1; }
ok "Captura del panel: ha-smoke.png"
if [[ "${STOP:-}" == 1 ]]; then stop; ok "Home Assistant cerrado"
else
  echo
  ok "${B}Abierto en http://localhost:8123/wow-test/wow${N}  (wow / wowcards)"
  echo "  ${D}Tras cambiar código: make build && cp dist/*.js .ha-local/config/www/ y recarga. Para cerrarlo: STOP=1 make test-ha, o docker rm -f wow-ha${N}"
fi
