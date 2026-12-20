"""Prints the PASS/FAIL table of scripts/verify-no-clearnet.sh from a Jest JSON report."""
import json, os, sys
report, pcap, suites = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
try:
    results = json.load(open(report))["testResults"]
except (OSError, ValueError, KeyError):
    results = []
# Jest reports absolute paths; on Windows they use backslashes and may differ in case.
key = lambda path: os.path.normcase(os.path.normpath(path))
by_file = {key(os.path.relpath(r["name"])): r for r in results}
rows, failed = [], 0
for suite in suites:
    r = by_file.get(key(suite))
    if r is None:
        rows.append(("FAIL", suite, "did not run"))
        failed += 1
        continue
    tests = r["assertionResults"]
    bad = sum(t["status"] == "failed" for t in tests)
    ok = r["status"] == "passed" and bad == 0
    failed += not ok
    rows.append(("PASS" if ok else "FAIL", suite, f"{len(tests) - bad}/{len(tests)} tests"))
rows.append(("PASS" if pcap == 0 else "FAIL", "scripts/nym-pcap-report.py --self-test", "pcap reader"))
failed += pcap != 0
width = max(len(r[1]) for r in rows)
for status, name, note in rows:
    print(f"{status}  {name.ljust(width)}  {note}")
print()
print("These checks run the lookup code with a mocked network. They show that a")
print("lookup with private lookups on goes to the Nym transport only and fails")
print("instead of falling back to clearnet. They capture no device traffic and")
print("prove nothing about what a phone sends. scripts/e2e-nym-capture.md")
print("describes the capture that would.")
print()
print("RESULT: " + ("PASS" if failed == 0 else f"FAIL ({failed})"))
sys.exit(1 if failed else 0)
