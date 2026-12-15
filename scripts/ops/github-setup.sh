#!/usr/bin/env bash
# Comprueba que el repositorio de GitHub está como debe. No crea ni configura nada:
# en Wowsome lo hace OpenTofu (wowsome-infra/comunidad.tf). La única excepción son
# los avisos privados de vulnerabilidades, que el proveedor de OpenTofu no admite.
# Se puede repetir sin miedo.
source "$(dirname "$0")/lib.sh"
need_gh
SLUG=$(repo_slug)
api() { gh api -H "Accept: application/vnd.github+json" "$@"; }
fail=0
bad() { err "$*"; fail=1; }
FIX="lo arregla OpenTofu: wowsome-infra → make plan / make apply"

step "1/6 Repositorio $SLUG"
gh repo view "$SLUG" >/dev/null 2>&1 || die "No existe. $FIX"
[[ "$(gh repo view "$SLUG" --json visibility -q .visibility)" == "PUBLIC" ]] && ok "Existe y es público" || bad "No es público ($FIX)"

step "2/6 Remoto y main"
git remote get-url origin >/dev/null 2>&1 || { git remote add origin "https://github.com/$SLUG.git"; ok "Remoto origin añadido"; }
if git ls-remote --exit-code --heads origin main >/dev/null 2>&1; then ok "main está en GitHub"
else warn "main aún no está en GitHub. Primer push (pide confirmación): git push -u origin main"; fi

step "3/6 Permisos de GitHub Actions"
[[ "$(api "repos/$SLUG/actions/permissions/workflow" -q .default_workflow_permissions)" == "write" ]] \
  && ok "Las pipelines pueden abrir la PR de cada versión" || bad "Actions sin permiso de escritura ($FIX)"

step "4/6 Seguridad"
api "repos/$SLUG/vulnerability-alerts" >/dev/null 2>&1 && ok "Alertas de Dependabot" || bad "Alertas de Dependabot desactivadas ($FIX)"
[[ "$(api "repos/$SLUG" -q .security_and_analysis.secret_scanning_push_protection.status 2>/dev/null)" == "enabled" ]] \
  && ok "Detección de secretos con bloqueo al subirlos" || bad "Detección de secretos desactivada ($FIX)"
if [[ "$(api "repos/$SLUG/private-vulnerability-reporting" -q .enabled 2>/dev/null)" == "true" ]]; then
  ok "Avisos privados de vulnerabilidades"
else
  api -X PUT "repos/$SLUG/private-vulnerability-reporting" >/dev/null && ok "Avisos privados de vulnerabilidades (activados ahora)"
fi

step "5/6 Protección de main"
api "repos/$SLUG/rulesets" -q '.[].name' 2>/dev/null | grep -qx "main protegida" \
  && ok "Todo entra por PR con las pruebas en verde" || bad "Falta la protección de main ($FIX)"

step "6/6 CI"
run=$(gh run list -R "$SLUG" --workflow ci.yml --limit 1 --json status,conclusion -q '.[0] | "\(.status) \(.conclusion)"' 2>/dev/null || true)
ok "Última CI: ${run:-todavía ninguna}"

echo
[[ $fail -eq 0 ]] || die "Hay ajustes que faltan. $FIX"
ok "${B}github.com/$SLUG listo.${N} Siguiente: ${B}make beta${N} (o mira cómo va con make status)"
echo "  ${D}GitHub Sponsors se activa en github.com/sponsors (necesita datos bancarios).${N}"
