#!/usr/bin/env bash
# Rellena YOUR_GITHUB_USER, YOUR_NAME y YOUR_KOFI_USER en todo el repo.
# Usuario: de `gh`, o pregunta. Nombre: de git config. Ko-fi: argumento (vacío = se quitan sus enlaces).
source "$(dirname "$0")/lib.sh"
KOFI="${1:-}"
user=""
if command -v gh >/dev/null && gh auth status >/dev/null 2>&1; then user=$(gh api user -q .login); fi
[[ -n "$user" ]] || read -r -p "Tu usuario de GitHub: " user
[[ "$user" =~ ^[A-Za-z0-9-]+$ ]] || die "Usuario no válido: $user"
name=$(git config user.name || true)
[[ -n "$name" ]] || read -r -p "Tu nombre (para la licencia): " name

files=$(grep -rlE "YOUR_(GITHUB_USER|NAME|KOFI_USER)" --exclude-dir={node_modules,.git,dist,scripts} . || true)
[[ -n "$files" ]] || { ok "No queda ningún marcador."; exit 0; }
for f in $files; do
  U="$user" NM="$name" perl -pi -e 's/YOUR_GITHUB_USER/$ENV{U}/g; s/YOUR_NAME/$ENV{NM}/g' "$f"
  if [[ -n "$KOFI" ]]; then K="$KOFI" perl -pi -e 's/YOUR_KOFI_USER/$ENV{K}/g' "$f"
  else perl -ni -e 'print unless /YOUR_KOFI_USER/' "$f"; fi
done
ok "Rellenado en: $(echo "$files" | tr '\n' ' ')"
[[ -z "$KOFI" ]] && warn "Sin Ko-fi: he quitado sus enlaces. Para ponerlo: git checkout -- . && make init KOFI=tuusuario"
npm run --silent build >/dev/null && ok "dist/ recompilado con la URL de tu repo"
