# Claims audit

Each factual statement of README.md, FORK_README.md, ZCASHME_PROFILE_CHECK.md, docs/FEATURES.md, docs/LIMITATIONS.md, docs/COMPARISON.md and docs/WHO_LEARNS_WHAT.md, with where it is shown. Statements that repeat one another across files share a row. The audit was made at `f7924b1` on 19 Dec 2026 and updated for Match names locally the same day.

Status values:

- **test**: a Jest test in this repository shows it. Every cited file exists. The test names that docs/THREAT_MODEL.md cites (195 found by a script, 27 of them in rows 135 to 142, and 12 added on 19 Dec 2026 in rows 138 and 143 to 150) were matched against the test files.
- **emulator**: an emulator run shows it, with a run log, a txid or a screenshot in this repository.
- **code**: the code or a file in the repository shows it directly (a constant, a count, a script output).
- **stated only**: nothing in the repository shows it. The last column says what was done.

## README.md

| Statement | Where shown | Status |
| --- | --- | --- |
| The amount and the memo never reach the name servers | `__tests__/SendConfirm.zcashMe.flow.unit.tsx`, `znsResolveRequest` in `app/uris/znsRpc.ts` (the name alone), THREAT_MODEL row 2 | test |
| (old) "whether you paid never reaches the name servers" | False with Show names in history on: `app/uris/reverseZns.ts` sends each paid address | rewritten in `fc5c569` |
| A paid address reaches the indexer only with Show names in history on | `__tests__/History.znsNames.unit.tsx` (no request with the switch off), `historyNames = false` in `SettingsFileClass.ts` | test |
| With Private lookups on the servers see a Nym exit | `__tests__/privateLookups.everyCaller.unit.test.ts` (route), `docs/nym/RUN-ANDROID-2026-12-19.md` ("via Nym") | test, emulator |
| The APK is a release build of `da5fc83`, 90,327,115 bytes, its SHA-256 | The release page of `build-weekend-2026-rc3` (GitHub digest) | code (outside the repository) |
| The APK defaults to mainnet | `app/uris/serverUris.ts:20-22`, `app/LoadingApp/LoadingApp.tsx:162-165` | code |
| A typed name resolved on the emulator, clearnet and Nym | `docs/nym/RUN-ANDROID-2026-12-19.md` | emulator |
| Other-alphabet names ask no registry | `__tests__/Send.nameInput.unit.tsx` | test |
| A Zcash.me profile with another address warns, the payment keeps the ZNS address | `__tests__/SendConfirm.zcashMe.flow.unit.tsx` | test |
| The pin warning on a moved name | `__tests__/Send.znsCheck.unit.tsx`, `__tests__/Confirm.znsPin.unit.tsx` | test |
| Scan, paste and link get the label check, a scan sends no lookup before the user asks | `__tests__/Send.scanEntry.unit.tsx` | test |
| `4a9245e` opened the fund's donation link on the emulator | `docs/RUN-TESTNET-2026-12-19.md` | emulator |
| The invoice payment over Nym: a failed first try, then tx `7001c619…b959cde7` in 3 blocks | `docs/RUN-TESTNET-2026-12-19.md`, `docs/img/testnet-b3-*.png`, `testnet-b5a-*.png`, `testnet-b5-*.png` | emulator |
| `rc3` shows "Invoice #8 · 300 ₸ · dukeni-almaty · invoice code E7G2V9F5" | `docs/img/testnet-z-invoice-fixed.png` | emulator |
| `rc3` History labels it "Invoice payment · dukeni-almaty" | `docs/img/rc3-history-invoice-tag.png` (the row is cut at "dukeni-al…" on screen) | emulator |
| Every THREAT_MODEL statement names its test | The 195 cited names found by a script were matched against the test files. Rows 44, 45 and 46 say how they were checked outside Jest | test |
| The first five Not proven items (no traffic capture, no phone or iOS, Match names locally run once on the emulator, most review warnings not on a device, Nym time measured once) | Statements of absence | listed under Not proven |
| The Ashyq Qor request is testnet, mainnet refuses it | `__tests__/Send.scanEntry.unit.tsx` | test |
| Who learns what table | `docs/WHO_LEARNS_WHAT.md`, rows below | code |
| Check it in 5 minutes: the expected output of the three commands | `verify-no-clearnet.sh` printed RESULT: PASS at `d17d59c`. `count-own-tests.sh` printed the counts at `d17d59c`. The five-suite Jest line was not run on its own at `d17d59c`, and the full run there passed with those five suites in it | code, test |
| `rc3` resolved `aaron.zec` over Nym on mainnet, Review stayed disabled at 0.0 ZEC | `docs/img/rc3-mainnet-aaron-lookup.png` | emulator |
| A testnet Review showed the fresh-name card for `zingopaytest.zec`, and a link labelled `zingopaytest.zcash` with another address waited for the tick, nothing sent, APK of `88d1341` | `docs/img/testnet-zt-send-fresh.png`, `docs/img/testnet-zt-review-fresh.png`, `docs/img/testnet-zt-review-checked.png`, `docs/img/testnet-zt-qrlabel-send.png`, `docs/img/testnet-zt-qrlabel-review.png` | emulator |
| Match names locally: no request carries the name or the address, Nym only with private lookups on, fails closed, memory only, count and SHA-256 in Settings | `__tests__/localRegistry.lookups.unit.test.ts`, `__tests__/znsRegistry.unit.test.ts`, `__tests__/localRegistry.memoryOnly.unit.tsx`, `__tests__/Settings.localRegistry.unit.tsx`, `__tests__/privateLookups.everyCaller.unit.test.ts`, THREAT_MODEL rows 135 to 142, 144 and 149 | test (mocked indexer, not on a device) |
| Match names locally on the emulator: two downloads of 439 names in 5 pages over Nym with the same SHA-256 `1b9efb1b6f9ba737`, `aaron.zec` via Nym, counters ZNS 10 over Nym 10, zcash.me 0, the registry cleared after the lock screen | `docs/img/live-local-registry-send.png`, `docs/img/live-local-registry-cleared.png`, `docs/img/live-local-registry-settings.png` (the 439 line and the counters). The clearing follows from `componentWillUnmount` in `app/LoadedApp/LoadedApp.tsx` | emulator (one run, unpublished APK of `5882a85`, SHA-256 `16f79c30…97885352`) |
| The emulator traffic capture of 19 Dec 2026 | Its report held no wallet traffic, not even the `zec.global` sync | not evidence: its PASS is used nowhere as proof (`scripts/e2e-nym-capture.md`) |
| Match names locally is off by default and changes nothing when off | `__tests__/SettingsFileImpl.localRegistry.ts`, `__tests__/localRegistry.lookups.unit.test.ts` (local matching off) | test |
| 479 suites and 4283 tests at `dad8e74` (latest full run); 478 suites and 4258 tests at `d2a0884`; 477 suites and 4244 tests at `866c9d9`; 475 suites and 4225 tests at `9452c23`; 475 suites and 4222 tests at `bd7313a`; 474 suites and 4198 tests, `tsc` 0 errors and `eslint` 0 errors / 14 warnings at `c9957d6` (4196 at `3f580df`, 4195 at `977ab7c`); earlier 4194 tests at `9ca145d`; 4193 tests, `tsc` and `eslint` at 0 errors at `67816f7` | Local full runs. Their logs are not in the repository | stated only: README says the logs are not kept and that `scripts/verify-from-clone.sh` reruns them |
| Look-alike names (Cyrillic or Greek letters drawn like Latin ones, full-width Latin, zero-width, byte-order and direction characters, mixed alphabets) are blocked in Send and in signed requests before any lookup, with the character named | `app/uris/lookalikeReason.ts`, `__tests__/lookalikeReason.unit.test.ts` (asserts `fetch` is not called), `__tests__/Send.nameInput.unit.tsx` at `dad8e74` | tested in Jest, not on a device; not in the rc5 APK |
| 139 of 475 test files, 1078 call sites in them and 76 in upstream files, of 3226, were added after `93dc58a` (at `6f13e33`) | `scripts/count-own-tests.sh` | code |
| `npx eslint .` gives 0 errors and 14 warnings in upstream files | Rerun on 19 Dec 2026: 14 warnings in 4 files that this fork did not change | code |
| Nine upstream defects, each with a test that fails on upstream | `__tests__/upstreamBugs.unit.test.ts`, the run steps in `docs/UPSTREAM_BUGS.md` (16 failed on upstream) | test |
| The earlier video `zingo-zcashme-check.mp4` is 76 seconds | The file's duration (`mdls`) | code |
| The comparison with Zeno names the files read | Zeno is outside this repository | stated only: the README says "we did not run it" and marks unread points as not verified |
| Names in Zingo downloads the whole registry | Their own description | stated only: labelled "by its own description" |
| zingolib, zcashname-sdk and React Native versions | `binding-layer.json`, `package.json` | code |
| Building needs `ghcr.io` | `REGISTRY = 'ghcr.io'` in `node_modules/zingolib-bundle-pin/lib/bundle_pin.mjs` | code |
| `yarn android:prod` builds prodDebug | `package.json` | code |
| iOS has no mixnet request and Settings hides the switch | `__tests__/Settings.privateLookups.unit.tsx` | test |
| The Zcash.me check, Check my name and the address book lines run on mainnet only | `__tests__/Send.zcashMePrefetch.unit.tsx`, `__tests__/CheckName.unit.tsx`, `__tests__/AddressBook.zcashMe.unit.tsx` (testnet) | test |
| A re-registration never happened on mainnet, the warning ran as Jest tests | `__tests__/Confirm.znsPin.unit.tsx` | test (the absence is listed under Not proven) |
| The path picture holds no addresses | No address pattern found in `docs/path-of-money.svg` | code |
| Team, challenge, AI use, license | Statements about the entry | not technical |

## FORK_README.md

| Statement | Where shown | Status |
| --- | --- | --- |
| The test counts and the own share | As in README | see README |
| Kazakh holds every key of the English catalog | `__tests__/translations.keyParity.unit.test.ts`. A key count on 19 Dec 2026 after Match names locally: 1889 in `en`, 1889 in `kk`, none missing | test |
| Plan steps 1 to 4 done, in the files named | `app/uris/zcashMeProfile.ts`, `screens/Confirm/components/ZcashMeNote.tsx`, the Tests section of ZCASHME_PROFILE_CHECK | code, test |
| Status log rows | Commit history | code (`git log`) |
| `pr/zcashme-check` and `pr/kazakh-locale` with their PR descriptions | Both files exist on those branches | code |
| Match names locally keeps the typed name from the indexer, over the route of Private lookups, not in `rc3` | `__tests__/localRegistry.lookups.unit.test.ts`, `__tests__/znsRegistry.unit.test.ts` | test (mocked indexer). Replaced the `zns-private-lookup` text |

## ZCASHME_PROFILE_CHECK.md

| Statement | Where shown | Status |
| --- | --- | --- |
| The review notes for each Zcash.me answer | `__tests__/Confirm.zcashMe.unit.tsx`, `__tests__/SendConfirm.zcashMe.flow.unit.tsx` | test |
| Screens are Storybook renders with sample data | The capture method in the file | code |
| `GET https://zcash.me/api/lookup/<username>`, 5 s clearnet, 30 s Nym | `LOOKUP_URL` in `app/uris/zcashMeProfile.ts`, `__tests__/lookupTransport.unit.test.ts` | code, test |
| (old) "the endpoint Cake Wallet uses" | Nothing in the repository | stated only: removed in `fc5c569` |
| The live API returned these fields on 2026-12-18 | One shell call, no output kept | stated only: now says the output is not kept |
| Cache 10 minutes, 200 names, memory only, one request for prefetch and review | `__tests__/zcashMeProfile.unit.test.ts`, `__tests__/SendConfirm.zcashMe.flow.unit.tsx` | test |
| Prefetch 400 ms after the pick, nothing before it | `__tests__/Send.zcashMePrefetch.unit.tsx` | test |
| Name normalization and the ASCII rule | `__tests__/znsName.typed.unit.test.ts`, `__tests__/zcashMeProfile.unit.test.ts` | test |
| Response hardening (200, JSON, 64 KB, control, format, bidi, zero-width and line-separator characters, Hangul fillers) | `__tests__/zcashMeProfile.unit.test.ts` | test |
| Pins: 32 hex digits of SHA-256, per wallet, Forget, the tick | `__tests__/znsPin.unit.test.ts`, `__tests__/znsPinStore.unit.test.ts`, `__tests__/Confirm.znsPin.unit.tsx`, `__tests__/SendConfirm.znsPin.flow.unit.tsx` | test |
| The registration in a pin and the action words of the live indexer | `__tests__/znsRegistration.unit.test.ts` (mocked). The action words come from one shell run | test. The live words: stated only, LIMITATIONS says the output is not kept |
| What this payment shows | `__tests__/paymentLeaks.unit.test.ts`, `__tests__/Confirm.leaks.unit.tsx` | test |
| Check my name and Request with my name | `__tests__/nameSelfCheck.unit.test.ts`, `__tests__/CheckName.unit.tsx`, `__tests__/Receive.nameRequest.unit.tsx` | test |
| Zcash.me outcome in the detail and the address book, 200 records, no address | `__tests__/zcashMeSent.unit.test.ts`, `__tests__/contactZcashMe.unit.test.ts`, `__tests__/AddressBook.zcashMe.unit.tsx` | test |
| The 30-day reminder | `__tests__/znsRecheckDue.unit.test.ts`, `__tests__/AddressBook.recheck.unit.tsx` | test |
| Names in History | `__tests__/reverseZns.unit.test.ts`, `__tests__/History.znsNames.unit.tsx` | test |
| Address words | `__tests__/addressWords.unit.test.ts`, `__tests__/AddressWords.screens.unit.tsx`, `__tests__/Confirm.addressWords.unit.tsx`. The review words on the emulator: `docs/img/testnet-b3-zingo-review.png` | test, emulator |
| The Zcash.me switch, off for a new wallet, no request with it off | `__tests__/Settings.zcashMe.unit.tsx`, `__tests__/SettingsFileImpl.zcashMeCheck.ts` | test |
| Private lookups, no clearnet fallback | `scripts/verify-no-clearnet.sh` (10 suites, PASS on 19 Dec 2026) | test |
| Match names locally | As in FORK_README | test (mocked indexer) |
| AQ1 memos: 72 vectors from `core/memo.py` | `__mocks__/dataMocks/aq1MemoVectors.json` holds 72, `__tests__/aq1Memo.unit.test.ts` | code, test |
| 46 donor search vectors shared with the Android fork | `__mocks__/dataMocks/donorSearchVectors.json` holds 46 cases, `__tests__/sharedVectorFiles.unit.test.ts` | code, test |
| Invoices | `__tests__/aq1Memo.unit.test.ts`, `__tests__/Send.aq1Uri.unit.tsx`, the rc3 screenshots | test, emulator |
| The test list by area | Each cited file exists | code |
| Proving "I own this name" | Marked design only, not built | not a claim about the app |

## docs/FEATURES.md

| Statement | Where shown | Status |
| --- | --- | --- |
| The protections list (look-alikes, pin, registration, public name, cached age, name service down, QR label, Check again over Nym, whose address, Why?, offline, memo names, only checked recipients, copied then pasted) | The tests named in the Category II table and in ZCASHME_PROFILE_CHECK Tests, THREAT_MODEL rows | test |
| Sent to a name keeps no address | `__tests__/Send.znsCheck.unit.tsx`, `__tests__/ValueTransferDetail.znsSent.unit.tsx` (THREAT_MODEL row 127) | test |
| Copy check report holds no address or memo | `__tests__/Confirm.checkReport.unit.tsx` | test |
| Where each request goes matches the request constants, opening sends nothing | `__tests__/networkMap.unit.test.ts`, `__tests__/Settings.networkMap.unit.tsx` | test |
| Public Wi-Fi mode | `__tests__/Settings.publicWifi.unit.tsx` | test |
| Requests this session, numbers in memory | `__tests__/requestCounter.unit.test.ts`, `__tests__/Settings.requests.unit.tsx` | test |
| Match names locally | As in FORK_README | test (mocked indexer) |
| The "Check it in 5 minutes" steps | Instructions. Step 3 matches the emulator run log. The others match the tests and stories they name and were not run on a device | test, emulator for step 3 |
| The first Nym lookup took about 40 s and the run did not log the split | `docs/nym/RUN-ANDROID-2026-12-19.md` | emulator |
| What each check proves and does not prove | Definitions from the code paths above | code |

## docs/LIMITATIONS.md

| Statement | Where shown | Status |
| --- | --- | --- |
| Mainnet only for the Zcash.me parts, pins work on testnet | Tests with testnet in `__tests__/Send.zcashMePrefetch.unit.tsx` and `__tests__/AddressBook.zcashMe.unit.tsx` | test |
| Links are text, no picture | `__tests__/zcashMeProfile.unit.test.ts` (link filter), `ZcashMeNote.tsx` | test, code |
| The Latin look-alike check knows only this phone's names | `__tests__/confusable.unit.test.ts` | test |
| The indexer field words from one mainnet run | One shell run | stated only: now says the output is not kept |
| Reverse lookup ran from a shell | One shell run | stated only: now says the output is not kept |
| The Nym run from a Mac, 5.4 to 13 s for a first request | `docs/nym/RUN-2026-12-19.md` | code (run log) |
| Match names locally: 439 names and about 140 KB on 2026-12-18, pages of 100, at most 40 pages, which keeps up to 3,999 names | The 439 and 140 KB are from `ZNS_PRIVATE_LOOKUP.md` on that branch. The page size and cap are `REGISTRY_PAGE` and `REGISTRY_MAX_PAGES` in `app/uris/znsRegistry.ts` | stated (the counts), code (the limits) |
| Building needs `ghcr.io` | As in README | code |
| Upstream defects shown with Jest, screen steps not recorded | `docs/UPSTREAM_BUGS.md` | test |

## docs/COMPARISON.md

| Statement | Where shown | Status |
| --- | --- | --- |
| Our column | The README rows above | test, emulator, code |
| The Zeno and Names in Zingo columns | Their own descriptions | stated only: every cell is labelled "their statement (not checked by us)" |

## docs/WHO_LEARNS_WHAT.md

| Statement | Where shown | Status |
| --- | --- | --- |
| The lookups and their requests | `app/uris/znsRpc.ts`, `app/uris/resolveZnsName.ts`, `app/uris/reverseZns.ts`, `app/uris/zcashMeProfile.ts` | code |
| Switch defaults | `app/AppState/classes/SettingsFileClass.ts` | code |
| No fallback to clearnet with private lookups on | `__tests__/privateLookups.everyCaller.unit.test.ts` and the other suites of `scripts/verify-no-clearnet.sh` | test |
| What the Nym gateway and exit see | Nym's design, `docs/nym/README.md` | stated only: the page says no device capture backs it |
| OkHttp sends the host unresolved to the SOCKS5 proxy | The desktop JVM relay run in `docs/nym/README.md` | code (run log). On a device: not shown, said in nym/README |
