#!/bin/bash
set -euo pipefail
project="$(cd "$(dirname "$0")/.." && pwd)"
repo=Battsengel-Ember/scriptmongolia
remote="https://github.com/$repo.git"
export TZ=Asia/Ulaanbaatar GH_HOST=github.com GIT_TERMINAL_PROMPT=0
if [[ -s "$project/.git/gh-cli/hosts.yml" ]]; then
  export GH_CONFIG_DIR="$project/.git/gh-cli"
fi
if [[ "$(gh api user --jq '[.login,.id] | join("/")')" != "Battsengel-Ember/278955346" ]]; then
  echo 'Cannot verify the Battsengel-Ember account. Check connectivity and GitHub CLI.' >&2
  exit 1
fi
if [[ "$(gh api "repos/$repo" --jq '[.full_name,.default_branch,.fork,.archived,.permissions.push] | join("/")')" != "$repo/main/false/false/true" ]]; then
  echo 'Unexpected repository, default branch or push access.' >&2
  exit 1
fi
scratch="$(mktemp -d)"
trap 'rm -rf "$scratch"' EXIT
gitgh() { git -c credential.helper= -c 'credential.helper=!gh auth git-credential' "$@"; }
gitgh clone --quiet --single-branch --branch main "$remote" "$scratch/repo"
cd "$scratch/repo"
test "$(git remote get-url --push origin)" = "$remote"
export npm_config_cache="$scratch/npm-cache"
npm ci --ignore-scripts --no-audit --no-fund
base="$(git rev-parse HEAD)"
day="$(date +%F)"
node scripts/daily.js --prepare
head="$(git rev-parse HEAD)"
if [[ "$head" = "$base" ]]; then
  echo 'Daily target already reached.'
  exit 0
fi
npm test
npm run build
git diff --check "$base" "$head"
test -z "$(git status --porcelain)"
test "$day" = "$(date +%F)"
# A concurrent push must cause a fresh count on a new clone. Never force or rebase.
test "$(gitgh ls-remote origin refs/heads/main | cut -f1)" = "$base"
gitgh push origin HEAD:refs/heads/main
test "$(gitgh ls-remote origin refs/heads/main | cut -f1)" = "$head"
node scripts/daily.js --verify "$base"
