#!/usr/bin/env bash
# Publishes a pre-release. Without an argument the version is derived automatically:
#   base   = the version release-please is preparing in its pending PR (or the next patch)
#   suffix = the next beta number for that base
# Usage: make beta [V=1.2.0-beta.1]   (FORCE=1 skips the green-main check)
source "$(dirname "$0")/lib.sh"
need_gh
SLUG=$(repo_slug)
V="${1:-}"

step "Checking main"
last=$(gh run list -R "$SLUG" --workflow ci.yml --branch main --limit 1 --json conclusion -q '.[0].conclusion')
if [[ "$last" != success ]]; then
  [[ "${FORCE:-}" == 1 ]] || die "The latest CI run on main is not green ($last). Fix it first, or use FORCE=1."
  warn "CI on main is $last; continuing because FORCE=1"
else
  ok "CI on main is green"
fi

if [[ -z "$V" ]]; then
  base=$(gh pr list -R "$SLUG" --label "autorelease: pending" --json title -q '.[0].title' | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' || true)
  if [[ -z "$base" ]]; then
    stable=$(gh release list -R "$SLUG" --exclude-pre-releases --limit 1 --json tagName -q '.[0].tagName' | tr -d v)
    stable=${stable:-$(pkg_version)}
    IFS=. read -r a b c <<<"$stable"; base="$a.$b.$((c + 1))"
    warn "No unreleased feat/fix changes; using $base"
  fi
  n=$(git ls-remote --tags origin "refs/tags/v$base-beta.*" | grep -oE 'beta\.[0-9]+$' | cut -d. -f2 | sort -n | tail -1)
  V="$base-beta.$(( ${n:-0} + 1 ))"
fi
[[ "$V" =~ ^[0-9]+\.[0-9]+\.[0-9]+-beta\.[0-9]+$ ]] || die "Invalid version: $V (expected 1.2.3-beta.4)"

step "Beta v$V"
confirm "Publish v$V to users who opted in to pre-releases?" || die "Cancelled"
before=$(gh run list -R "$SLUG" --workflow beta.yml --limit 1 --json databaseId -q '.[0].databaseId' || true)
gh workflow run beta.yml -R "$SLUG" -f version="$V"
for _ in $(seq 30); do
  id=$(gh run list -R "$SLUG" --workflow beta.yml --limit 1 --json databaseId -q '.[0].databaseId')
  [[ -n "$id" && "$id" != "$before" ]] && break; sleep 2
done
echo "  ${D}Building and running the full test suite (~10 min)…${N}"
gh run watch -R "$SLUG" "$id" --exit-status >/dev/null || die "The beta did not pass: gh run view -R $SLUG $id --log-failed"
ok "Published: https://github.com/$SLUG/releases/tag/v$V"

cat <<MSG

${B}Announcement for testers${N}
---
WOW Cards v$V is available as a beta.
It appears under Settings → Updates (within 6 hours; to check now: Settings → Marketplace → WOW Cards → ⋮ → Check for updates).
Release notes: https://github.com/$SLUG/releases/tag/v$V
Found a problem? https://github.com/$SLUG/issues/new?template=bug.yml&labels=beta
---
MSG
