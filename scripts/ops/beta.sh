#!/usr/bin/env bash
# Publica una beta. Sin argumento, elige la versión sola:
#   base = la versión que release-please prepara en su PR (o la siguiente de parche)
#   número = la siguiente beta de esa base.
source "$(dirname "$0")/lib.sh"
need_gh
SLUG=$(repo_slug)
V="${1:-}"

step "Comprobando main"
last=$(gh run list -R "$SLUG" --workflow ci.yml --branch main --limit 1 --json conclusion -q '.[0].conclusion')
if [[ "$last" != success ]]; then
  [[ "${FORCE:-}" == 1 ]] || die "La última CI de main no está en verde ($last). Arréglala antes (o FORCE=1)."
  warn "CI de main en $last, sigo por FORCE=1"
else ok "CI de main en verde"; fi

if [[ -z "$V" ]]; then
  base=$(gh pr list -R "$SLUG" --label "autorelease: pending" --json title -q '.[0].title' | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' || true)
  if [[ -z "$base" ]]; then
    stable=$(gh release list -R "$SLUG" --exclude-pre-releases --limit 1 --json tagName -q '.[0].tagName' | tr -d v)
    stable=${stable:-$(pkg_version)}
    IFS=. read -r a b c <<<"$stable"; base="$a.$b.$((c + 1))"
    warn "No hay cambios pendientes de versión (feat/fix); uso $base"
  fi
  n=$(git ls-remote --tags origin "refs/tags/v$base-beta.*" | grep -oE 'beta\.[0-9]+$' | cut -d. -f2 | sort -n | tail -1)
  V="$base-beta.$(( ${n:-0} + 1 ))"
fi
[[ "$V" =~ ^[0-9]+\.[0-9]+\.[0-9]+-beta\.[0-9]+$ ]] || die "Versión no válida: $V (formato 1.2.3-beta.4)"

step "Beta v$V"
confirm "Publicar v$V para quienes tienen activadas las pre-versiones?" || die "Cancelado"
before=$(gh run list -R "$SLUG" --workflow beta.yml --limit 1 --json databaseId -q '.[0].databaseId' || true)
gh workflow run beta.yml -R "$SLUG" -f version="$V"
for _ in $(seq 30); do
  id=$(gh run list -R "$SLUG" --workflow beta.yml --limit 1 --json databaseId -q '.[0].databaseId')
  [[ -n "$id" && "$id" != "$before" ]] && break; sleep 2
done
echo "  ${D}Compilando y pasando todas las pruebas (~10 min)…${N}"
gh run watch -R "$SLUG" "$id" --exit-status >/dev/null || die "La beta no ha pasado las pruebas: gh run view -R $SLUG $id --log-failed"
ok "Publicada: https://github.com/$SLUG/releases/tag/v$V"

cat <<MSG

${B}Mensaje para los testers${N} (cópialo):
---
Nueva beta de WOW Cards: v$V
Te llega en Ajustes → Actualizaciones (puede tardar hasta 6 h; para forzarlo: Ajustes → Marketplace → WOW Cards → ⋮ → Buscar actualizaciones).
Novedades: https://github.com/$SLUG/releases/tag/v$V
¿Algo raro? https://github.com/$SLUG/issues/new?template=bug.yml&labels=beta
---
MSG
