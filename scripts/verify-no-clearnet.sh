#!/bin/bash
# Runs the tests of the no-clearnet-fallback rule for private lookups and the
# self-test of the pcap reader, then prints a PASS/FAIL table.
#
# Usage: scripts/verify-no-clearnet.sh (from the repository root, after yarn install)

set -u
cd "$(dirname "$0")/.."

suites=(
  __tests__/lookupTransport.unit.test.ts
  __tests__/lookupRoute.unit.test.ts
  __tests__/privateLookups.unit.test.ts
  __tests__/privateLookups.noFallback.unit.test.ts
  __tests__/privateLookups.everyCaller.unit.test.ts
  __tests__/privateLookups.cacheRoute.unit.test.ts
  __tests__/privateLookups.ui.unit.tsx
  __tests__/Settings.privateLookups.unit.tsx
  __tests__/znsRegistry.unit.test.ts
  __tests__/localRegistry.lookups.unit.test.ts
)

# python3 on Linux and macOS; on Windows python3 may be the Store stub, so try python and py too.
PY=
for c in python3 python py; do
  if "$c" -c '' >/dev/null 2>&1; then PY=$c; break; fi
done
if [ -z "$PY" ]; then echo "Python 3 not found (tried python3, python, py)" >&2; exit 1; fi

out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT

npx jest --maxWorkers=1 --json --outputFile="$out/jest.json" "${suites[@]}" >"$out/jest.log" 2>&1
"$PY" scripts/nym-pcap-report.py --self-test >"$out/pcap.log" 2>&1
pcap=$?

"$PY" scripts/verify-no-clearnet-table.py "$out/jest.json" "$pcap" "${suites[@]}"
status=$?
if [ "$status" -ne 0 ]; then
  tail -n 40 "$out/jest.log" "$out/pcap.log"
fi
exit "$status"
