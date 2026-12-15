#!/usr/bin/env bash
# Turns local changes into a pull request: branch, full checks, commit, push and PR.
# Usage: make pr MSG="fix(door): keep the row layout closed"
source "$(dirname "$0")/lib.sh"
need_gh
MSG="${1:-}"
[[ "$MSG" =~ ^(feat|fix|perf|docs|chore|refactor|test|ci|build)(\([a-z0-9-]+\))?!?:\ .+ ]] \
  || die 'MSG must be a Conventional Commit, e.g. "fix(door): keep the row layout closed"'
[[ -n "$(git status --porcelain)" ]] || die "Nothing to commit."

branch=$(git rev-parse --abbrev-ref HEAD)
if [[ "$branch" == main ]]; then
  branch=$(echo "$MSG" | sed -E 's/^([a-z]+)(\([^)]*\))?!?: */\1\//; s/[^A-Za-z0-9/]+/-/g; s/-+$//' | tr '[:upper:]' '[:lower:]' | cut -c1-50)
  git switch -c "$branch"
fi

step "Checks (same as CI)"
make --no-print-directory check

step "Commit and pull request"
# dist/ is only rebuilt and committed by the release pipeline, never in regular PRs.
git checkout -- dist 2>/dev/null || true; git clean -fdq dist
git add -A
git commit -qm "$MSG"
git push -u origin "$branch"
gh pr create --title "$MSG" --body-file .github/pull_request_template.md >/dev/null 2>&1 || true
url=$(gh pr view --json url -q .url)
ok "Pull request: $url"
echo "  ${D}Follow CI with: make watch. Merge with squash once it is green.${N}"
