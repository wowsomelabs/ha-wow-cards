#!/usr/bin/env bash
# One-screen overview of pipelines, releases, security alerts and community activity. Read-only.
source "$(dirname "$0")/lib.sh"
need_gh
SLUG=$(repo_slug)
icon() { case "$1" in success) echo "${G}✓${N}";; failure|cancelled|timed_out) echo "${R}✗${N}";; "") echo "${D}·${N}";; *) echo "${Y}…${N}";; esac; }
last_run() { gh run list -R "$SLUG" --workflow "$1" ${2:+--branch "$2"} --limit 1 --json conclusion,status,createdAt,url \
  -q '.[0] | "\(if .status=="completed" then .conclusion else .status end)|\(.createdAt[0:16])|\(.url)"' 2>/dev/null; }

echo "${B}WOW Cards · $SLUG${N}"

step "Pipelines"
for wf in "ci.yml|main|CI on main" "nightly.yml||Real Home Assistant (nightly)" "codeql.yml|main|CodeQL" "release.yml|main|Release"; do
  IFS='|' read -r file br label <<<"$wf"
  IFS='|' read -r c when url <<<"$(last_run "$file" "$br")"
  printf "  %s %-32s %s %s\n" "$(icon "$c")" "$label" "${D}${when/T/ }${N}" "$([[ $c == failure ]] && echo "$url")"
done

step "Releases"
stable=$(gh release list -R "$SLUG" --exclude-pre-releases --limit 1 --json tagName,publishedAt -q '.[0] | "\(.tagName) (\(.publishedAt[0:10]))"')
beta=$(gh release list -R "$SLUG" --limit 10 --json tagName,isPrerelease,publishedAt -q '[.[]|select(.isPrerelease)][0] | "\(.tagName) (\(.publishedAt[0:10]))"')
pend=$(gh pr list -R "$SLUG" --label "autorelease: pending" --json title,url -q '.[0] | "\(.title)  \(.url)"')
echo "  Stable:    ${stable:-none yet}"
echo "  Beta:      ${beta:-none}"
echo "  Pending:   ${pend:-nothing (no unreleased feat/fix)}"

step "Security"
# Code scanning mixes CodeQL findings in the code with OpenSSF Scorecard checks on the repository.
count_alerts() { gh api "repos/$SLUG/code-scanning/alerts?state=open&per_page=100" -q "[.[] | select($1)] | length" 2>/dev/null || echo "?"; }
cs=$(count_alerts '.tool.name == "CodeQL"')
sc=$(count_alerts '.tool.name != "CodeQL"')
dep=$(gh api "repos/$SLUG/dependabot/alerts?state=open&per_page=100" -q length 2>/dev/null || echo "?")
adv=$(gh api "repos/$SLUG/security-advisories?state=triage" -q length 2>/dev/null || echo "?")
printf "  %s Open CodeQL alerts: %s   %s Dependabot: %s   %s Private advisories to triage: %s\n" \
  "$([[ $cs == 0 ]] && icon success || icon failure)" "$cs" "$([[ $dep == 0 ]] && icon success || icon failure)" "$dep" \
  "$([[ $adv == 0 ]] && icon success || icon failure)" "$adv"
echo "  OpenSSF Scorecard checks below their maximum score: $sc (repository practices, not code findings)"
known=$(node -p "Object.keys(require('./tests/known-issues.json')).length")
echo "  Known issues tracked in tests/known-issues.json: $known"

step "Community"
gh issue list -R "$SLUG" --state open --limit 8 --json number,title,labels,createdAt \
  -q '.[] | "  #\(.number) \(.title) \([.labels[].name]|join(","))"' || true
n_is=$(gh issue list -R "$SLUG" --state open --json number -q length)
n_pr=$(gh pr list -R "$SLUG" --state open --json number -q length)
stars=$(gh api "repos/$SLUG" -q .stargazers_count)
echo "  Open issues: $n_is · Open PRs: $n_pr · ★ $stars"
