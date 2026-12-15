#!/usr/bin/env bash
# shellcheck disable=SC2016  # checks are strings evaluated later, so single quotes are intentional
# Checks the local toolchain. Read-only.
source "$(dirname "$0")/lib.sh"
fail=0
check() { if eval "$2" >/dev/null 2>&1; then ok "$1"; else err "$1 — $3"; fail=1; fi; }
soft()  { if eval "$2" >/dev/null 2>&1; then ok "$1"; else warn "$1 — $3"; fi; }

step "Required"
check "Node.js 20+" '[[ $(node -p "process.versions.node.split(\".\")[0]") -ge 20 ]]' "install the current LTS: https://nodejs.org"
check "Dependencies" '[[ -d node_modules/@playwright ]]' "make install"
check "Test browser" 'node -e "require(\"fs\").accessSync(require(\"playwright\").chromium.executablePath())"' "npx playwright install chromium"
check "git" 'git --version' "install git"

step "Releasing and monitoring"
soft "GitHub CLI (gh)" 'command -v gh' "https://cli.github.com"
soft "gh authenticated" 'gh auth status' "gh auth login"
soft "origin remote" 'git remote get-url origin' "git remote add origin https://github.com/wowsomelabs/ha-wow-cards.git"

step "Real Home Assistant tests (make test-ha)"
if docker info >/dev/null 2>&1; then ok "Docker"; elif command -v uv >/dev/null; then ok "uv (Home Assistant runs from Python, without Docker)"; else warn "Neither Docker nor uv found — install one of them"; fi

echo
[[ $fail == 0 ]] && ok "${B}Ready${N}" || die "Required tools are missing"
