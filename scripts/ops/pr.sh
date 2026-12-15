#!/usr/bin/env bash
# Del cambio que tienes en local a una PR: rama, comprobaciones, commit y PR.
# Uso: make pr MSG="fix: la puerta no cierra en modo fila"
source "$(dirname "$0")/lib.sh"
need_gh
MSG="${1:-}"
[[ "$MSG" =~ ^(feat|fix|perf|docs|chore|refactor|test|ci)(\([a-z0-9-]+\))?!?:\ .+ ]] \
  || die 'El mensaje tiene que ser tipo «fix: qué arregla» (feat, fix, perf, docs, chore…)'
[[ -n "$(git status --porcelain)" ]] || die "No hay cambios."

branch=$(git rev-parse --abbrev-ref HEAD)
if [[ "$branch" == main ]]; then
  branch=$(echo "$MSG" | sed -E 's/^([a-z]+)(\([^)]*\))?!?: */\1\//; s/[^A-Za-z0-9/]+/-/g; s/-+$//' | tr A-Z a-z | cut -c1-50)
  git switch -c "$branch"
fi

step "Comprobaciones (lo mismo que la CI)"
make --no-print-directory check

step "Commit y PR"
# dist/ no viaja en las PR normales: lo compila y sube la pipeline en la PR de versión.
git checkout -- dist 2>/dev/null || true; git clean -fdq dist
git add -A
git commit -qm "$MSG"
git push -u origin "$branch"
gh pr create --title "$MSG" --body-file .github/pull_request_template.md >/dev/null 2>&1 || true
url=$(gh pr view --json url -q .url)
ok "PR: $url"
echo "  ${D}Sigue la CI con: make watch. Cuando esté en verde: gh pr merge --squash${N}"
