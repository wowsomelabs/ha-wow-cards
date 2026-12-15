#!/usr/bin/env bash
# Comprueba las herramientas. No cambia nada.
source "$(dirname "$0")/lib.sh"
fail=0
check() { if eval "$2" >/dev/null 2>&1; then ok "$1"; else err "$1 — $3"; fail=1; fi; }
soft()  { if eval "$2" >/dev/null 2>&1; then ok "$1"; else warn "$1 — $3"; fi; }

step "Imprescindible"
check "Node 20 o más" '[[ $(node -p "process.versions.node.split(\".\")[0]") -ge 20 ]]' "instala Node 22: https://nodejs.org"
check "Dependencias instaladas" '[[ -d node_modules/@playwright ]]' "make install"
check "Navegador de pruebas" 'node -e "require(\"fs\").accessSync(require(\"playwright\").chromium.executablePath())"' "npx playwright install chromium"
check "git" 'git --version' "instala git"

step "Para publicar y vigilar"
soft "GitHub CLI (gh)" 'command -v gh' "https://cli.github.com"
soft "Sesión de gh" 'gh auth status' "gh auth login"
soft "Remoto origin" 'git remote get-url origin' "lo añade make github-setup cuando OpenTofu haya creado el repo"
if grep -rq YOUR_GITHUB_USER README.md package.json 2>/dev/null; then warn "Marcadores sin rellenar — make init"; else ok "Marcadores rellenados"; fi

step "Para probar en Home Assistant real (make test-ha)"
if docker info >/dev/null 2>&1; then ok "Docker"; elif command -v uv >/dev/null; then ok "uv (sin Docker: HA se instala con Python)"; else warn "Ni Docker ni uv — instala uno de los dos"; fi

echo
[[ $fail == 0 ]] && ok "${B}Todo listo${N}" || die "Falta algo de lo imprescindible"
