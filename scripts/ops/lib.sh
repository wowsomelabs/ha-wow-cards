#!/usr/bin/env bash
# Shared helpers for the maintenance scripts in scripts/ops (sourced, not executed).
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."

# shellcheck disable=SC2034  # colours are used by the scripts that source this file
if [[ -t 1 ]]; then B=$'\e[1m'; G=$'\e[32m'; Y=$'\e[33m'; R=$'\e[31m'; D=$'\e[2m'; N=$'\e[0m'; else B=''; G=''; Y=''; R=''; D=''; N=''; fi
ok()   { echo "${G}✓${N} $*"; }
warn() { echo "${Y}!${N} $*"; }
err()  { echo "${R}✗${N} $*" >&2; }
step() { echo; echo "${B}$*${N}"; }
die()  { err "$*"; exit 1; }

# Yes/no prompt. YES=1 answers yes non-interactively (automation and CI).
confirm() {
  [[ "${YES:-}" == 1 ]] && return 0
  read -r -p "$* [y/N] " a; [[ "$a" =~ ^[yY] ]]
}

need_gh() {
  command -v gh >/dev/null || die "GitHub CLI (gh) is required: https://cli.github.com"
  gh auth status >/dev/null 2>&1 || die "gh is not authenticated. Run: gh auth login"
}

# owner/repo from the origin remote, falling back to package.json before a remote exists.
repo_slug() {
  local url
  url=$(git remote get-url origin 2>/dev/null || node -p "require('./package.json').repository.url")
  url=${url%.git}; url=${url#git+}
  echo "$url" | sed -E 's#^.*github\.com[:/]##'
}

pkg_version() { node -p "require('./package.json').version"; }
