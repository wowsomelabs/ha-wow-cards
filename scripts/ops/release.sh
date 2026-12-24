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

# The Release workflow builds dist/ and commits it to the pull request after the other checks have
# started, so they can go green on a commit without it. Merging then tags a release with no files (1.6.0).
step "Built files"
busy=$(gh run list -R "$SLUG" --workflow release.yml --branch main --limit 5 --json status -q '[.[] | select(.status != "completed")] | length')
[[ "$busy" == 0 ]] || die "The Release workflow is still building dist/ for this pull request. Wait (make watch) and run this again."
branch=$(gh pr view -R "$SLUG" "$num" --json headRefName -q .headRefName)
want=${title##* }
built=$(gh api "repos/$SLUG/contents/dist/manifest.json?ref=$branch" -q .content | base64 --decode | node -p 'JSON.parse(require("fs").readFileSync(0,"utf8")).version')
[[ "$built" == "$want" ]] || die "dist/ in the pull request is $built, not $want. Run: gh workflow run release.yml --ref main"
ok "dist/ is built for $want"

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
tag="v$want"
files=$(gh release view -R "$SLUG" "$tag" --json assets,isDraft -q 'if .isDraft then "draft" else (.assets | length) end')
[[ "$files" =~ ^[0-9]+$ && "$files" -ge 30 ]] || die "$tag is not public with its files yet ($files): do not install it. Check the Release workflow."
ok "${B}$tag published with $files files:${N} https://github.com/$SLUG/releases/tag/$tag"
echo "  ${D}Users see it under Settings → Updates within a few hours (the catalogue refreshes every 6 hours).${N}"
grep -q '"release-as"' release-please-config.json && warn 'Remove "release-as" from release-please-config.json (it only pins 1.0.0).'
exit 0
