#!/bin/bash
# Counts the test files and the `it`/`test` call sites this fork added after
# upstream dev, from git alone. A static count: it runs no test, and an
# `.each` table counts once.
#
# Usage: scripts/count-own-tests.sh [upstream commit]

set -eu
cd "$(dirname "$0")/.."
echo "Counting test files from git history; this takes about 3.5 minutes..." >&2

base=${1:-93dc58abb778860cd6a7ed445042fa42e44ad86f}
call='\b(it|test)(\.(each|only|skip|concurrent)(\([^)]*\))?)?(`[^`]*`)?\s*\('
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

tests() {
  grep -E '(^|/)__tests__/.*\.(js|jsx|ts|tsx)$|\.(test|spec)\.(js|jsx|ts|tsx)$' |
    grep -vE '^(node_modules|visual)/|__snapshots__|/__mocks__/' || true
}

sites() {
  grep -cE "$call" || true
}

git ls-tree -r --name-only HEAD | tests | sort >"$work/now"
git ls-tree -r --name-only "$base" | tests | sort >"$work/base"
comm -23 "$work/now" "$work/base" >"$work/ours"
comm -12 "$work/now" "$work/base" >"$work/kept"

count() {
  local rev=$1 list=$2 total=0 n f
  while IFS= read -r f; do
    n=$(git show "$rev:$f" | sites)
    total=$((total + n))
  done <"$list"
  echo "$total"
}

ours=$(count HEAD "$work/ours")
kept_now=$(count HEAD "$work/kept")
kept_base=$(count "$base" "$work/kept")

echo "Upstream commit:                         ${base:0:7}"
echo "Test files now:                          $(wc -l <"$work/now" | tr -d ' ')"
echo "Test files added after upstream:         $(wc -l <"$work/ours" | tr -d ' ')"
echo "it/test call sites now:                  $((ours + kept_now))"
echo "  in the added files:                    $ours"
echo "  added to upstream files (net):         $((kept_now - kept_base))"
echo "A static count from git. An .each table counts once, and Jest reports more tests at run time."
