#!/usr/bin/env bash
# Verifies the GitHub repository settings. It does not create or configure the repository:
# that is managed as code in the organisation's infrastructure repository. The only setting
# applied here is private vulnerability reporting, which the Terraform provider does not support.
# Safe to run repeatedly.
source "$(dirname "$0")/lib.sh"
need_gh
SLUG=$(repo_slug)
api() { gh api -H "Accept: application/vnd.github+json" "$@"; }
fail=0
bad() { err "$*"; fail=1; }
FIX="managed in the infrastructure repository (OpenTofu)"

step "1/6 Repository $SLUG"
gh repo view "$SLUG" >/dev/null 2>&1 || die "Repository not found ($FIX)"
[[ "$(gh repo view "$SLUG" --json visibility -q .visibility)" == "PUBLIC" ]] && ok "Exists and is public" || bad "Not public ($FIX)"

step "2/6 Remote and main"
git remote get-url origin >/dev/null 2>&1 || { git remote add origin "https://github.com/$SLUG.git"; ok "Added origin remote"; }
if git ls-remote --exit-code --heads origin main >/dev/null 2>&1; then ok "main is on GitHub"
else warn "main is not on GitHub yet: git push -u origin main"; fi

step "3/6 GitHub Actions permissions"
[[ "$(api "repos/$SLUG/actions/permissions/workflow" -q .can_approve_pull_request_reviews)" == "true" ]] \
  && ok "Workflows can open the release pull request" || bad "Workflows cannot create pull requests ($FIX)"

step "4/6 Security"
api "repos/$SLUG/vulnerability-alerts" >/dev/null 2>&1 && ok "Dependabot alerts" || bad "Dependabot alerts disabled ($FIX)"
[[ "$(api "repos/$SLUG" -q .security_and_analysis.secret_scanning_push_protection.status 2>/dev/null)" == "enabled" ]] \
  && ok "Secret scanning with push protection" || bad "Secret scanning push protection disabled ($FIX)"
if [[ "$(api "repos/$SLUG/private-vulnerability-reporting" -q .enabled 2>/dev/null)" == "true" ]]; then
  ok "Private vulnerability reporting"
else
  api -X PUT "repos/$SLUG/private-vulnerability-reporting" >/dev/null && ok "Private vulnerability reporting (enabled now)"
fi

step "5/6 Branch protection"
grep -qx "Protect main" <<<"$(api "repos/$SLUG/rulesets" -q '.[].name' 2>/dev/null)" \
  && ok "main requires a pull request with green checks" || bad "Branch protection for main is missing ($FIX)"

step "6/6 CI"
run=$(gh run list -R "$SLUG" --workflow ci.yml --limit 1 --json status,conclusion -q '.[0] | "\(.status) \(.conclusion)"' 2>/dev/null || true)
ok "Latest CI run: ${run:-none yet}"

echo
[[ $fail -eq 0 ]] || die "Some settings are missing ($FIX)."
ok "${B}github.com/$SLUG is ready.${N} Next: make beta (or make status)"
