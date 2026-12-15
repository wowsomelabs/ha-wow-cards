#!/usr/bin/env bash
# Utilidades comunes de las recetas.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."

# shellcheck disable=SC2034  # los colores se usan en los scripts que cargan este archivo
if [[ -t 1 ]]; then B=$'\e[1m'; G=$'\e[32m'; Y=$'\e[33m'; R=$'\e[31m'; D=$'\e[2m'; N=$'\e[0m'; else B=''; G=''; Y=''; R=''; D=''; N=''; fi
ok()   { echo "${G}✓${N} $*"; }
warn() { echo "${Y}!${N} $*"; }
err()  { echo "${R}✗${N} $*" >&2; }
step() { echo; echo "${B}$*${N}"; }
die()  { err "$*"; exit 1; }

# Pregunta sí/no. Con YES=1 contesta que sí sin preguntar (para Claude o para CI).
confirm() {
  [[ "${YES:-}" == 1 ]] && return 0
  read -r -p "$* [s/N] " a; [[ "$a" =~ ^[sSyY] ]]
}

need_gh() {
  command -v gh >/dev/null || die "Falta gh (GitHub CLI): https://cli.github.com"
  gh auth status >/dev/null 2>&1 || die "gh no tiene sesión. Ejecuta: gh auth login"
}

# owner/repo a partir del remoto origin, o del package.json si aún no hay remoto.
repo_slug() {
  local url
  url=$(git remote get-url origin 2>/dev/null || node -p "require('./package.json').repository.url")
  url=${url%.git}; url=${url#git+}
  echo "$url" | sed -E 's#^.*github\.com[:/]##'
}

pkg_version() { node -p "require('./package.json').version"; }
