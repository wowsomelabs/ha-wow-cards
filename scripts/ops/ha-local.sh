#!/usr/bin/env bash
# Starts a real Home Assistant instance with demo entities and a dashboard that renders every card,
# then runs the smoke test against it. Uses Docker when available, otherwise installs Home Assistant
# into a Python virtualenv with uv.
#
# Environment:
#   HA_VERSION=beta   Home Assistant image tag (Docker only; default: stable)
#   STOP=1            stop Home Assistant once the smoke test finishes
# The instance listens on http://localhost:8123 (user "wow", password "wowcards": local test data only).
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
cp -R tests/ha-smoke/config/. "$ROOT/config/"
cp dist/*.{js,png} "$ROOT/config/www/"

step "Starting Home Assistant ($VERSION)"
if docker info >/dev/null 2>&1; then
  docker run -d --name wow-ha -p 8123:8123 -v "$ROOT/config:/config" -e TZ=Europe/Madrid \
    "ghcr.io/home-assistant/home-assistant:$VERSION" >/dev/null
  ok "Docker"
elif command -v uv >/dev/null; then
  [[ "$VERSION" == stable ]] || warn "Only the stable release is available without Docker"
  if [[ ! -x $ROOT/venv/bin/hass ]]; then
    echo "  ${D}Installing Home Assistant into a virtualenv (first run only, takes a few minutes)…${N}"
    uv venv -q --python 3.14 "$ROOT/venv" 2>/dev/null || uv venv -q --python 3.13 "$ROOT/venv"
    VIRTUAL_ENV=$ROOT/venv uv pip install -q homeassistant
  fi
  nohup "$ROOT/venv/bin/hass" -c "$ROOT/config" >"$ROOT/ha.log" 2>&1 &
  echo $! >"$ROOT/hass.pid"
  ok "Python (log: .ha-local/ha.log)"
else
  die "Docker or uv is required (https://docs.astral.sh/uv/)"
fi

step "Loading the cards"
HA_PASSWORD=wowcards node tests/ha-smoke/smoke.mjs || { err "Smoke test failed; screenshot saved to ha-smoke.png"; [[ "${STOP:-}" == 1 ]] && stop; exit 1; }
ok "Dashboard screenshot: ha-smoke.png"
step "Messages and actions of the cards"
HA_PASSWORD=wowcards node tests/ha-smoke/alerts.mjs || { err "Alerts test failed"; [[ "${STOP:-}" == 1 ]] && stop; exit 1; }
if [[ "${STOP:-}" == 1 ]]; then
  stop; ok "Home Assistant stopped"
else
  echo
  ok "${B}Running at http://localhost:8123/wow-test/wow${N}  (wow / wowcards)"
  echo "  ${D}After a code change: make build && cp dist/*.{js,png} .ha-local/config/www/ and reload. Stop it with STOP=1 make test-ha or docker rm -f wow-ha.${N}"
fi
