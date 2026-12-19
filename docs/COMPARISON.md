# Three ZNS forks of Zingo

This fork, [Zeno (ToxGL/zingo-pc)](https://github.com/ToxGL/zingo-pc) and [Names in Zingo (azaslight/zingo-pc)](https://github.com/azaslight/zingo-pc) add Zcash Name Service features to Zingo. The column of this fork cites this repository. The other two columns repeat what each project states about itself. We did not run or test either of them. "Not stated" means we did not find the point in what we read.

| | This fork | Zeno, their statement (not checked by us) | Names in Zingo, their statement (not checked by us) |
| --- | --- | --- | --- |
| Platform | Zingo mobile, React Native. Ran on an Android 14 emulator | Zingo PC, desktop | Zingo PC, desktop |
| Lookups over Nym | Yes, off by default. HTTPS GET and POST over the Nym proxy in the app, no clearnet retry ([docs/nym/README.md](nym/README.md)) | Yes. Nym inside ZingoLib, mostly Zingo Labs' work. Their part is the HTTPS POST over Nym | Not stated |
| Local registry (the name never leaves the device) | Yes, optional and off by default: Match names locally. The download goes over Nym when private lookups are on, direct when they are off (`__tests__/znsRegistry.unit.test.ts`, `__tests__/localRegistry.lookups.unit.test.ts`). One emulator run over Nym on mainnet: two downloads of 439 names in 5 pages with the same SHA-256, `aaron.zec` resolved from them. Jest tests with a mocked indexer for the rest | Not stated | Yes. Downloads the whole ZNS registry and matches names locally |
| Names in History | Yes, off by default, reverse lookup then a forward check ([docs/FEATURES.md](FEATURES.md)) | Yes. Batch reverse lookup in History via Nym | Yes. Names in History and search by name |
| Zcash.me card | Yes. The review compares the profile address with the ZNS address and warns on a mismatch | Yes. Blocks the payment on an address mismatch | Not stated |
| Look-alike names and hidden characters | A row "Letters from another alphabet" with no lookup, Latin look-alikes of saved and paid names, hidden characters flagged in memo names ([docs/FEATURES.md](FEATURES.md)) | Not stated | Not stated |
| Name registration in the wallet | No | Yes. A `ZNS:claim` memo | Not stated |
| Petitions to a name holder | No | Yes | Not stated |
| A live payment | Testnet, through Review and Confirm, tx `7001c619…b959cde7`, to a shop invoice link without a ZNS name ([RUN-TESTNET-2026-12-19.md](RUN-TESTNET-2026-12-19.md)) | Not stated | Yes. A live payment to `almatymeetup.zcash` |
| Traffic outside Nym | Jest tests of the no-fallback rule (`scripts/verify-no-clearnet.sh`). No device traffic capture | "E2E 6/6, 0 leaks outside Nym" | Not stated |
| Tests | 439 suites and 3723 tests in the full run at `5882a85`, upstream suites included. 103 of the 439 test files were added after upstream `93dc58a`, with 773 of the 2893 `it`/`test` call sites, and 48 more call sites were added to upstream files (a static count from git by `scripts/count-own-tests.sh` at `5882a85`, `.each` tables counted once) | Not stated | Not stated |

The README section "This fork and Zeno" compares the two with Zeno's source files read through the GitHub API.
