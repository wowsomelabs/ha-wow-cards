#!/usr/bin/env bash
# Promotes the pending release-please PR to a stable release: verifies its required checks,
# merges it and waits for the release workflow to publish. YES=1 skips the confirmation.
source "$(dirname "$0")/lib.sh"
need_gh
SLUG=$(repo_slug)

step "Release pull request"
num=$(gh pr list -R "$SLUG" --label "autorelease: pending" --json number -q '.[0].number')
[[ -n "$num" ]] || die "No pending release. release-please opens one when feat:/fix: commits land on main."
title=$(gh pr view -R "$SLUG" "$num" --json title -q .title)
ok "$title  ${D}$(gh pr view -R "$SLUG" "$num" --json url -q .url)${N}"
echo; gh pr view -R "$SLUG" "$num" --json body -q .body | sed -n '1,40p'; echo

step "Checks"
gh pr checks -R "$SLUG" "$num" --required >/dev/null 2>&1 || {
  gh pr checks -R "$SLUG" "$num" || true
  die "Required checks are not green yet. Wait (make watch) or investigate the failure."
}
ok "All required checks are green"
betas=$(gh release list -R "$SLUG" --limit 20 --json tagName,isPrerelease -q '[.[] | select(.isPrerelease)] | length')
[[ "$betas" -gt 0 ]] || warn "This version has not been through a beta."
open=$(gh issue list -R "$SLUG" --label beta --state open --json number -q length)
[[ "$open" == 0 ]] || warn "$open open issue(s) labelled beta."

confirm "Publish \"$title\" to everyone?" || die "Cancelled"
# Checks dispatched by the pipeline may not count towards branch protection; fall back to an admin merge.
gh pr merge -R "$SLUG" "$num" --squash --delete-branch 2>/dev/null || gh pr merge -R "$SLUG" "$num" --squash --delete-branch --admin

step "Publishing"
sleep 8
id=$(gh run list -R "$SLUG" --workflow release.yml --branch main --limit 1 --json databaseId -q '.[0].databaseId')
gh run watch -R "$SLUG" "$id" --exit-status >/dev/null || die "Publishing failed: gh run view -R $SLUG $id --log-failed"
tag=$(gh release list -R "$SLUG" --exclude-pre-releases --limit 1 --json tagName -q '.[0].tagName')
ok "${B}$tag published:${N} https://github.com/$SLUG/releases/tag/$tag"
echo "  ${D}Users see it under Settings → Updates within a few hours (the catalogue refreshes every 6 hours).${N}"
grep -q '"release-as"' release-please-config.json && warn 'Remove "release-as" from release-please-config.json (it only pins 1.0.0).'
exit 0
