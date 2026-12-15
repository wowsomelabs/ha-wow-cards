#!/usr/bin/env bash
# Pasa a producción: busca la PR de versión de release-please, comprueba que está en verde,
# la fusiona y espera a que la versión quede publicada.
source "$(dirname "$0")/lib.sh"
need_gh
SLUG=$(repo_slug)

step "PR de versión"
num=$(gh pr list -R "$SLUG" --label "autorelease: pending" --json number -q '.[0].number')
[[ -n "$num" ]] || die "No hay versión pendiente. Se crea sola al fusionar cambios feat:/fix: en main."
title=$(gh pr view -R "$SLUG" "$num" --json title -q .title)
ok "$title  ${D}$(gh pr view -R "$SLUG" "$num" --json url -q .url)${N}"
echo; gh pr view -R "$SLUG" "$num" --json body -q .body | sed -n '1,40p'; echo

step "Comprobaciones"
gh pr checks -R "$SLUG" "$num" --required >/dev/null 2>&1 || {
  gh pr checks -R "$SLUG" "$num" || true
  die "La PR aún no está en verde. Espera (make watch) o revisa el fallo."
}
ok "Todas en verde"
betas=$(gh release list -R "$SLUG" --limit 20 --json tagName,isPrerelease -q '[.[] | select(.isPrerelease)] | length')
[[ "$betas" -gt 0 ]] || warn "Esta versión no ha pasado por beta."
open=$(gh issue list -R "$SLUG" --label beta --state open --json number -q length)
[[ "$open" == 0 ]] || warn "Hay $open issue(s) abiertos con la etiqueta beta."

confirm "Publicar «$title» para todo el mundo?" || die "Cancelado"
gh pr merge -R "$SLUG" "$num" --squash --delete-branch 2>/dev/null || gh pr merge -R "$SLUG" "$num" --squash --delete-branch --admin

step "Publicando"
sleep 8
id=$(gh run list -R "$SLUG" --workflow release.yml --branch main --limit 1 --json databaseId -q '.[0].databaseId')
gh run watch -R "$SLUG" "$id" --exit-status >/dev/null || die "Ha fallado la publicación: gh run view -R $SLUG $id --log-failed"
tag=$(gh release list -R "$SLUG" --exclude-pre-releases --limit 1 --json tagName -q '.[0].tagName')
ok "${B}$tag publicada:${N} https://github.com/$SLUG/releases/tag/$tag"
echo "  ${D}Los usuarios la verán en Ajustes → Actualizaciones en unas horas (el catálogo se revisa cada 6 h).${N}"
grep -q '"release-as"' release-please-config.json && warn "Quita \"release-as\" de release-please-config.json (solo servía para la 1.0.0)."
exit 0
