#!/usr/bin/env bash
# Pide la entrada en el catálogo oficial (hacs/default), del que bebe el Marketplace.
# Prepara el fork, la rama y el cambio; la PR se abre en el navegador para que marques tú
# las casillas de la plantilla (son declaraciones tuyas).
source "$(dirname "$0")/lib.sh"
need_gh
SLUG=$(repo_slug)

step "Requisitos"
[[ $(gh api "repos/$SLUG" -q .visibility) == public ]] || die "El repositorio tiene que ser público"
[[ -n $(gh api "repos/$SLUG" -q .description) ]] || die "Falta la descripción (wowsome-infra/comunidad.tf)"
gh release list -R "$SLUG" --exclude-pre-releases --limit 1 --json tagName -q '.[0].tagName' | grep -q . || die "Hace falta al menos una versión estable (make release)"
v=$(gh run list -R "$SLUG" --workflow ci.yml --branch main --limit 1 --json conclusion -q '.[0].conclusion')
[[ "$v" == success ]] || die "La CI de main (incluida la validación HACS) tiene que estar en verde"
ok "Público, con descripción, versión estable y validación en verde"

step "Fork y cambio"
WORK=$(mktemp -d)
gh repo fork hacs/default --clone=false >/dev/null 2>&1 || true
ME=$(gh api user -q .login)
gh repo clone "$ME/default" "$WORK/default" -- --depth 1 -q
cd "$WORK/default" || exit 1
git remote add upstream https://github.com/hacs/default.git 2>/dev/null || true
git fetch -q --depth 1 upstream master && git checkout -q -B "add-${SLUG//\//-}" upstream/master
grep -qi "\"$SLUG\"" plugin && die "$SLUG ya está en la lista"
SLUG="$SLUG" node -e '
  const fs=require("fs"); const l=JSON.parse(fs.readFileSync("plugin","utf8"));
  l.push(process.env.SLUG); l.sort((a,b)=>a.toLowerCase().localeCompare(b.toLowerCase()));
  fs.writeFileSync("plugin", JSON.stringify(l,null,2)+"\n");'
git commit -qam "Add $SLUG"
git push -q -u origin HEAD
ok "Rama lista en $ME/default"

step "PR"
echo "  Se abre el navegador con la PR. Rellena la plantilla (versión, enlace a la validación en verde) y envíala."
echo "  ${D}Tiene que salir de tu cuenta personal, no de una organización. La revisión puede tardar meses.${N}"
gh pr create -R hacs/default --head "$ME:add-${SLUG//\//-}" --title "Add $SLUG" --web
