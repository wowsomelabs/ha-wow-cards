#!/usr/bin/env bash
# Crea (si hace falta) y configura el repositorio en GitHub. Se puede repetir sin miedo:
# cada paso comprueba antes de cambiar.
source "$(dirname "$0")/lib.sh"
need_gh
grep -q YOUR_GITHUB_USER package.json && die "Primero: make init"
SLUG=$(repo_slug)
DESC="19 animated dashboard cards for Home Assistant: energy, weather, climate, lights, covers, doors, alarm and more."
api() { gh api -H "Accept: application/vnd.github+json" "$@"; }

step "1/7 Repositorio $SLUG"
if gh repo view "$SLUG" >/dev/null 2>&1; then
  ok "Ya existe"
else
  confirm "Crear github.com/$SLUG como PÚBLICO y subir main?" || die "Cancelado"
  [[ -n "$(git status --porcelain)" ]] && { git add -A; git commit -qm "chore: preparar publicación"; }
  gh repo create "$SLUG" --public --description "$DESC" --source . --remote origin --push
  ok "Creado y subido"
fi
git remote get-url origin >/dev/null 2>&1 || git remote add origin "https://github.com/$SLUG.git"

step "2/7 Descripción, temas, Issues y Discussions"
gh repo edit "$SLUG" --description "$DESC" --homepage "https://github.com/$SLUG#readme" \
  --enable-issues --enable-discussions --enable-wiki=false \
  --delete-branch-on-merge --enable-squash-merge --enable-merge-commit=false --enable-rebase-merge=false \
  --add-topic home-assistant --add-topic hacs --add-topic lovelace --add-topic lovelace-custom-card \
  --add-topic dashboard --add-topic custom-card --add-topic energy --add-topic weather >/dev/null
ok "Hecho (fusión por squash, ramas borradas al fusionar)"

step "3/7 Permisos de GitHub Actions"
api -X PUT "repos/$SLUG/actions/permissions/workflow" -f default_workflow_permissions=write -F can_approve_pull_request_reviews=true >/dev/null
ok "Las pipelines pueden escribir y abrir la PR de cada versión"

step "4/7 Seguridad"
api -X PUT "repos/$SLUG/vulnerability-alerts" >/dev/null && ok "Alertas de Dependabot"
api -X PUT "repos/$SLUG/automated-security-fixes" >/dev/null && ok "Arreglos automáticos de Dependabot"
api -X PUT "repos/$SLUG/private-vulnerability-reporting" >/dev/null && ok "Avisos privados de vulnerabilidades"
api -X PATCH "repos/$SLUG" -f 'security_and_analysis[secret_scanning][status]=enabled' \
  -f 'security_and_analysis[secret_scanning_push_protection][status]=enabled' >/dev/null 2>&1 \
  && ok "Detección de secretos (y bloqueo al subirlos)" || warn "Detección de secretos: actívala en Settings → Code security"

step "5/7 Protección de main"
RULES=$(mktemp)
cat > "$RULES" <<JSON
{
  "name": "main protegida",
  "target": "branch",
  "enforcement": "active",
  "conditions": { "ref_name": { "include": ["~DEFAULT_BRANCH"], "exclude": [] } },
  "bypass_actors": [ { "actor_id": 5, "actor_type": "RepositoryRole", "bypass_mode": "always" } ],
  "rules": [
    { "type": "deletion" },
    { "type": "non_fast_forward" },
    { "type": "pull_request", "parameters": {
        "required_approving_review_count": 0, "dismiss_stale_reviews_on_push": false,
        "require_code_owner_review": false, "require_last_push_approval": false,
        "required_review_thread_resolution": false, "allowed_merge_methods": ["squash"] } },
    { "type": "required_status_checks", "parameters": {
        "strict_required_status_checks_policy": false,
        "required_status_checks": [
          { "context": "Compilación, estilo, seguridad y peso" },
          { "context": "Pruebas en navegador (loader)" },
          { "context": "Pruebas en navegador (render)" },
          { "context": "Pruebas en navegador (security)" },
          { "context": "Pruebas en navegador (performance)" }
        ] } }
  ]
}
JSON
id=$(api "repos/$SLUG/rulesets" -q '.[] | select(.name=="main protegida") | .id' 2>/dev/null || true)
if [[ -n "$id" ]]; then api -X PUT "repos/$SLUG/rulesets/$id" --input "$RULES" >/dev/null; ok "Reglas actualizadas"
else api -X POST "repos/$SLUG/rulesets" --input "$RULES" >/dev/null; ok "Reglas creadas"; fi
rm -f "$RULES"
echo "  ${D}Todo entra por PR con las pruebas en verde. Tú (admin) puedes saltártelo en una emergencia.${N}"

step "6/7 Etiquetas"
gh label create bug --color d73a4a --description "Algo no funciona" --force -R "$SLUG" >/dev/null
gh label create idea --color a2eeef --description "Idea o tarjeta nueva" --force -R "$SLUG" >/dev/null
gh label create beta --color fbca04 --description "Encontrado en una beta" --force -R "$SLUG" >/dev/null
gh label create seguridad --color b60205 --description "Seguridad" --force -R "$SLUG" >/dev/null
ok "bug, idea, beta, seguridad"

step "7/7 Comprobación"
git push -u origin HEAD:main >/dev/null 2>&1 || true
run=$(gh run list -R "$SLUG" --workflow ci.yml --limit 1 --json status,conclusion -q '.[0] | "\(.status) \(.conclusion)"' 2>/dev/null || true)
ok "CI: ${run:-arrancando}"
echo
ok "${B}github.com/$SLUG listo.${N} Siguiente: ${B}make beta${N} (o mira cómo va con make status)"
echo "  ${D}Sponsors y Ko-fi se activan en sus webs: github.com/sponsors y ko-fi.com (necesitan tus datos bancarios).${N}"
