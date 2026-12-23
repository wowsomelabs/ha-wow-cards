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
# The commit is public: sign it with GitHub's noreply address, never with the machine's own email.
NOREPLY=$(gh api user -q '"\(.id)+\(.login)@users.noreply.github.com"')
[[ "$NOREPLY" =~ ^[0-9]+\+.+@users\.noreply\.github\.com$ ]] || die "Could not work out your GitHub noreply address"
export GIT_AUTHOR_EMAIL="$NOREPLY" GIT_COMMITTER_EMAIL="$NOREPLY"
gh repo clone "$ME/default" "$WORK/default" -- --depth 1 -q
cd "$WORK/default" || exit 1
git remote add upstream https://github.com/hacs/default.git 2>/dev/null || true
git fetch -q --depth 1 upstream master && git checkout -q -B "add-${SLUG//\//-}" upstream/master
grep -qi "\"$SLUG\"" plugin && die "$SLUG is already listed"
# Only inserts our entry: the catalogue compares by character code, not by locale, and re-sorting
# the list any other way would move other people's entries and fail its check.
SLUG="$SLUG" node -e '
  const fs=require("fs"); const l=JSON.parse(fs.readFileSync("plugin","utf8"));
  const key=process.env.SLUG.toLowerCase(), at=l.findIndex((x)=>x.toLowerCase()>key);
  l.splice(at<0?l.length:at,0,process.env.SLUG);
  fs.writeFileSync("plugin", JSON.stringify(l,null,2)+"\n");'
python3 scripts/is_sorted.py >/dev/null || die "The catalogue's own order check fails"
[[ "$(git diff --numstat)" == $'1\t0\tplugin' ]] || die "The change must be one added line in plugin: $(git diff --numstat)"
git commit -qam "Add $SLUG"
git push -q -u origin HEAD
ok "Branch ready in $ME/default"

step "Pull request"
echo "  The pull request opens in the browser. Complete the template (release, link to the green validation run) and submit it."
echo "  ${D}It must be opened from a personal account, not an organisation. Review can take months.${N}"
gh pr create -R hacs/default --head "$ME:add-${SLUG//\//-}" --title "Add $SLUG" --web
