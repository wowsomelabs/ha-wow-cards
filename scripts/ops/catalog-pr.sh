#!/usr/bin/env bash
# Requests inclusion in the default catalogue (hacs/default), which feeds the Marketplace.
# Prepares the fork, branch and change; the PR opens in the browser because its template
# checkboxes are declarations the maintainer must make personally.
source "$(dirname "$0")/lib.sh"
need_gh
SLUG=$(repo_slug)

step "Requirements"
[[ $(gh api "repos/$SLUG" -q .visibility) == public ]] || die "The repository must be public"
[[ -n $(gh api "repos/$SLUG" -q .description) ]] || die "The repository has no description"
[[ -n "$(gh release list -R "$SLUG" --exclude-pre-releases --limit 1 --json tagName -q '.[0].tagName')" ]] || die "At least one stable release is required (make release)"
v=$(gh run list -R "$SLUG" --workflow ci.yml --branch main --limit 1 --json conclusion -q '.[0].conclusion')
[[ "$v" == success ]] || die "CI on main, including HACS validation, must be green"
ok "Public, described, with a stable release and green validation"

step "Fork and change"
WORK=$(mktemp -d)
gh repo fork hacs/default --clone=false >/dev/null 2>&1 || true
ME=$(gh api user -q .login)
gh repo clone "$ME/default" "$WORK/default" -- --depth 1 -q
cd "$WORK/default" || exit 1
git remote add upstream https://github.com/hacs/default.git 2>/dev/null || true
git fetch -q --depth 1 upstream master && git checkout -q -B "add-${SLUG//\//-}" upstream/master
grep -qi "\"$SLUG\"" plugin && die "$SLUG is already listed"
SLUG="$SLUG" node -e '
  const fs=require("fs"); const l=JSON.parse(fs.readFileSync("plugin","utf8"));
  l.push(process.env.SLUG); l.sort((a,b)=>a.toLowerCase().localeCompare(b.toLowerCase()));
  fs.writeFileSync("plugin", JSON.stringify(l,null,2)+"\n");'
git commit -qam "Add $SLUG"
git push -q -u origin HEAD
ok "Branch ready in $ME/default"

step "Pull request"
echo "  The pull request opens in the browser. Complete the template (release, link to the green validation run) and submit it."
echo "  ${D}It must be opened from a personal account, not an organisation. Review can take months.${N}"
gh pr create -R hacs/default --head "$ME:add-${SLUG//\//-}" --title "Add $SLUG" --web
