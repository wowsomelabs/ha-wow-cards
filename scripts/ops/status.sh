#!/usr/bin/env bash
# Cómo está todo, en una pantalla. Solo lee.
source "$(dirname "$0")/lib.sh"
need_gh
SLUG=$(repo_slug)
icon() { case "$1" in success) echo "${G}✓${N}";; failure|cancelled|timed_out) echo "${R}✗${N}";; "") echo "${D}·${N}";; *) echo "${Y}…${N}";; esac; }
last_run() { gh run list -R "$SLUG" --workflow "$1" ${2:+--branch "$2"} --limit 1 --json conclusion,status,createdAt,url \
  -q '.[0] | "\(if .status=="completed" then .conclusion else .status end)|\(.createdAt[0:16])|\(.url)"' 2>/dev/null; }

echo "${B}WOW Cards · $SLUG${N}"

step "Pipelines"
for wf in "ci.yml|main|CI en main" "nightly.yml||Home Assistant real (nightly)" "codeql.yml|main|CodeQL" "release.yml|main|Release"; do
  IFS='|' read -r file br label <<<"$wf"
  IFS='|' read -r c when url <<<"$(last_run "$file" "$br")"
  printf "  %s %-32s %s %s\n" "$(icon "$c")" "$label" "${D}${when/T/ }${N}" "$([[ $c == failure ]] && echo "$url")"
done

step "Versiones"
stable=$(gh release list -R "$SLUG" --exclude-pre-releases --limit 1 --json tagName,publishedAt -q '.[0] | "\(.tagName) (\(.publishedAt[0:10]))"')
beta=$(gh release list -R "$SLUG" --limit 10 --json tagName,isPrerelease,publishedAt -q '[.[]|select(.isPrerelease)][0] | "\(.tagName) (\(.publishedAt[0:10]))"')
pend=$(gh pr list -R "$SLUG" --label "autorelease: pending" --json title,url -q '.[0] | "\(.title)  \(.url)"')
echo "  Estable:   ${stable:-ninguna todavía}"
echo "  Beta:      ${beta:-ninguna}"
echo "  Pendiente: ${pend:-nada (no hay feat/fix sin publicar)}"

step "Seguridad"
cs=$(gh api "repos/$SLUG/code-scanning/alerts?state=open&per_page=100" -q length 2>/dev/null || echo "?")
dep=$(gh api "repos/$SLUG/dependabot/alerts?state=open&per_page=100" -q length 2>/dev/null || echo "?")
adv=$(gh api "repos/$SLUG/security-advisories?state=triage" -q length 2>/dev/null || echo "?")
printf "  %s CodeQL abiertas: %s   %s Dependabot: %s   %s Avisos privados por revisar: %s\n" \
  "$([[ $cs == 0 ]] && icon success || icon failure)" "$cs" "$([[ $dep == 0 ]] && icon success || icon failure)" "$dep" \
  "$([[ $adv == 0 ]] && icon success || icon failure)" "$adv"
known=$(node -p "Object.keys(require('./tests/known-issues.json')).length")
echo "  Problemas conocidos en tests/known-issues.json: $known"

step "Comunidad"
gh issue list -R "$SLUG" --state open --limit 8 --json number,title,labels,createdAt \
  -q '.[] | "  #\(.number) \(.title) \([.labels[].name]|join(","))"' || true
n_is=$(gh issue list -R "$SLUG" --state open --json number -q length)
n_pr=$(gh pr list -R "$SLUG" --state open --json number -q length)
stars=$(gh api "repos/$SLUG" -q .stargazers_count)
echo "  Issues abiertos: $n_is · PR abiertas: $n_pr · ★ $stars"
