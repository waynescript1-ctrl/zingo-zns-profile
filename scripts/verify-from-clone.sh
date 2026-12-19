#!/bin/bash
# Checks this fork from a fresh clone: install, TypeScript, ESLint and Jest.
#
# Usage: scripts/verify-from-clone.sh [repository URL] [branch]
# Defaults: the fork on GitHub, branch zcashme-profile-check.
# Needs git, Node (see .nvmrc) and Yarn 1. Builds no app and starts no
# emulator. The clone goes into a new temporary directory, which is kept
# so the logs can be read; its path is printed at the end.
set -euo pipefail

repo="${1:-https://github.com/waynescript1-ctrl/zingo-zns-profile.git}"
branch="${2:-zcashme-profile-check}"

work="$(mktemp -d "${TMPDIR:-/tmp}/zingo-verify.XXXXXX")"
logs="${work}/logs"
mkdir -p "${logs}"

echo "Cloning ${repo} (${branch}) into ${work}/repo"
git clone --quiet --depth 1 --branch "${branch}" "${repo}" "${work}/repo"
cd "${work}/repo"
echo "Commit: $(git rev-parse --short HEAD)"

echo "Installing dependencies (yarn install --frozen-lockfile)"
# The postinstall step writes the gitignored swapKit stub. With no key in
# the environment it writes the placeholder that the README describes.
env -u SWAPKIT_API_KEY yarn install --frozen-lockfile >"${logs}/install.log" 2>&1
if [ ! -f app/swap/swapKitSecrets.ts ]; then
  env -u SWAPKIT_API_KEY node scripts/generate-swapkit-secrets.js >>"${logs}/install.log" 2>&1
fi

status=0
run() {
  local name="$1"
  shift
  echo "Running ${name}"
  if "$@" >"${logs}/${name}.log" 2>&1; then
    echo "  ${name}: passed"
  else
    echo "  ${name}: FAILED (see ${logs}/${name}.log)"
    status=1
  fi
}

run tsc npx tsc --noEmit
run eslint npx eslint .
run jest npx jest --maxWorkers=1

echo
echo "Totals"
grep -E '^(Test Suites|Tests|Snapshots):' "${logs}/jest.log" || echo "  no Jest summary found"
echo "Logs: ${logs}"
exit "${status}"
