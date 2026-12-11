#!/bin/bash
set -euo pipefail
project="$(cd "$(dirname "$0")/.." && pwd)"
remote=https://github.com/Battsengel-Ember/scriptmongolia.git
expected=Battsengel-Ember
if [[ -s "$project/.git/gh-cli/hosts.yml" ]]; then
  export GH_CONFIG_DIR="$project/.git/gh-cli"
fi
if [[ "$(gh api user --jq .login)" != "$expected" ]]; then
  echo "Sign in to GitHub CLI as $expected before publishing." >&2
  exit 1
fi
scratch="$(mktemp -d)"
trap 'rm -rf "$scratch"' EXIT
export GIT_TERMINAL_PROMPT=0
gitgh() { git -c credential.helper= -c 'credential.helper=!gh auth git-credential' "$@"; }
gitgh clone --quiet --single-branch --branch main "$remote" "$scratch/repo"
cd "$scratch/repo"
export npm_config_cache="$scratch/npm-cache"
npm ci --ignore-scripts --no-audit --no-fund
npm run daily
if [[ -z "$(git ls-files --others --exclude-standard -- tests/daily)" ]]; then
  echo 'Already published for the current Ulaanbaatar date.'
  exit 0
fi
npm test
npm run build
git add -- tests/daily
git -c user.name="$expected" -c user.email="278955346+Battsengel-Ember@users.noreply.github.com" commit -m "test: add automated bidirectional coverage for $(TZ=Asia/Ulaanbaatar date +%F)"
gitgh push origin HEAD:main
test "$(gitgh ls-remote origin refs/heads/main | cut -f1)" = "$(git rev-parse HEAD)"
