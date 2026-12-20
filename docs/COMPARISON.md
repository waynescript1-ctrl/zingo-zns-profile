# Three ZNS forks of Zingo

This fork, [Zeno (ToxGL/zingo-pc)](https://github.com/ToxGL/zingo-pc) and [Names in Zingo (azaslight/zingo-pc)](https://github.com/azaslight/zingo-pc) add Zcash Name Service features to Zingo. The column of this fork cites this repository. The other two columns repeat what each project states in its README: Zeno on branch `feat/zns-nym-integration`, Names in Zingo on branch `feat/zns-names-in-history`, both read through the GitHub API on 19 Dec 2026. We did not run or test either of them. "Not stated" means we did not find the point in what we read.

| | This fork | Zeno, their statement (not checked by us) | Names in Zingo, their statement (not checked by us) |
| --- | --- | --- | --- |
| Platform | Zingo mobile, React Native. Ran on an Android 14 emulator | Zingo PC, desktop | Zingo PC, desktop |
| Lookups over Nym | Yes, off by default. HTTPS GET and POST over the Nym proxy in the app, no clearnet retry ([docs/nym/README.md](nym/README.md)) | Yes. HTTPS GET and POST over Nym in ZingoLib, fail closed when the mixnet is off | No. Their limitations say the list download goes over the clear network |
| Local registry (the name never leaves the device) | Yes, optional and off by default: Match names locally. The download goes over Nym when private lookups are on, direct when they are off (`__tests__/znsRegistry.unit.test.ts`, `__tests__/localRegistry.lookups.unit.test.ts`). One emulator run over Nym on mainnet: two downloads of 439 names in 5 pages with the same SHA-256, `aaron.zec` resolved from them. Jest tests with a mocked indexer for the rest | Not stated | Yes. Downloads the whole registry and maps addresses to names in memory |
| Names in History | Yes, off by default, reverse lookup then a forward check ([docs/FEATURES.md](FEATURES.md)) | Yes. Batched reverse lookup in History over Nym | Yes, from the downloaded list |
| Search History by name | Yes. Reads only the names already shown and sends no request (`__tests__/History.nameSearch.unit.tsx`) | Yes. Bare, `.zcash` and `.zec` handles | Yes. `alice` finds payments to `alice.zcash` |
| Zcash.me card | Yes, Send waits for a tick. The review compares the profile address with the ZNS address, names both short addresses on a mismatch and holds the send button until the tick | Yes. Confirm waits for a checkbox on an address mismatch | Not stated |
| Look-alike names and hidden characters | A row "Letters from another alphabet" with no lookup, Latin look-alikes of saved and paid names, hidden characters flagged in memo names ([docs/FEATURES.md](FEATURES.md)) | Not stated | Not stated |
| Name registration in the wallet | Yes, on testnet. Get a name bought `pavlodarzec2012`, `tengecashier2012` and `almatyshop2012` on 20 Dec 2026 (heights 4,765,517, 4,765,523, 4,765,549; [NAME_REGISTRATION.md](NAME_REGISTRATION.md)). Renewal and address change run in Jest only | Yes. A `ZNS:claim` memo | Not stated |
| Petitions to a name holder | No | Yes | Not stated |
| A live payment | Testnet, through Review and Confirm, tx `7001c619…b959cde7`, to a shop invoice link without a ZNS name ([RUN-TESTNET-2026-12-19.md](RUN-TESTNET-2026-12-19.md)). On 20 Dec 2026, 0.0001 TAZ to the name `zingopaytest.zec`, looked up and sent over Nym, 3 confirmations | Not stated | Not stated as done. Their run steps name a testnet payment to `almatymeetup.zcash` |
| Traffic outside Nym | Jest tests of the no-fallback rule (`scripts/verify-no-clearnet.sh`). No device traffic capture | "6 / 6 PASS, 0 clearnet calls" from their script `verify-nym-zns-e2e.js` | Not stated |
| Tests | 473 suites and 4196 tests in the latest full run at `3f580df`, upstream suites included. Earlier, 464 suites and 4075 tests at `d17d59c`; 128 of those 464 test files were added after upstream `93dc58a`, with 969 of the 3108 `it`/`test` call sites, and 67 more call sites were added to upstream files (a static count from git by `scripts/count-own-tests.sh` at `d17d59c`, `.each` tables counted once) | 184 suites and 2268 tests, upstream suites included | Four test files listed, no totals |

The README section "This fork and Zeno" compares the two with Zeno's source files read through the GitHub API.

## Where each statement is backed

Each row takes a capability one of the two other projects names in its README and says what this fork has for it. "Their statement" quotes their README, not checked by us. Our column names the test, screen, transaction or script behind it, or says we do not have it.

| Capability | Their statement (not checked by us) | This fork | Our proof |
| --- | --- | --- | --- |
| Name registration from the wallet | Zeno: a four-step dialog that builds a `ZNS:claim` memo | Get a name: three testnet names bought from the app, each found in the ZNS registry afterwards | [NAME_REGISTRATION.md](NAME_REGISTRATION.md) |
| Petitions to a name holder | Zeno: petitions signed with shielded memos, with a JSON proof export | We do not have this | None |
| Desktop app | Zeno and Names in Zingo: Zingo PC | We do not have this. This fork is Zingo mobile only | None |
| A payment to a ZNS name on a chain | Names in Zingo: run steps with a testnet payment to `almatymeetup.zcash`. Zeno: not stated | 0.0001 TAZ to `zingopaytest.zec` on testnet, looked up and sent over Nym from the emulator on 20 Dec 2026, 3 confirmations. Its wallet payment id was not recorded | [../README.md](../README.md), [NAME_REGISTRATION.md](NAME_REGISTRATION.md) |
| A ZNS name resolved on a device or desktop over Nym | Zeno: mainnet and testnet lookups over Nym from their script | `aaron.zec` and `abraham.zec` resolved over Nym on an Android 14 emulator | [docs/img/rc3-mainnet-aaron-lookup.png](img/rc3-mainnet-aaron-lookup.png), [docs/nym/RUN-ANDROID-2026-12-19.md](nym/RUN-ANDROID-2026-12-19.md) |
| No clearnet fallback with Nym on | Zeno: lookups fail closed when the mixnet is off or not ready | A lookup the mixnet cannot carry fails and never goes out in the open | `__tests__/privateLookups.noFallback.unit.test.ts`, `scripts/verify-no-clearnet.sh`, THREAT_MODEL rows 37 and 38. No device traffic capture (see [LIMITATIONS.md](LIMITATIONS.md)) |
| Local registry, so the indexer never sees the name or address | Names in Zingo: the whole list downloaded over the clear network | The same idea for names and History addresses. The download takes Nym when private lookups are on | One emulator run over Nym on mainnet: 439 names in 5 pages, twice, with the same SHA-256 ([docs/img/live-local-registry-settings.png](img/live-local-registry-settings.png), [WHO_LEARNS_WHAT.md](WHO_LEARNS_WHAT.md#match-names-locally-a-third-mode)). `__tests__/localRegistry.lookups.unit.test.ts`, `__tests__/znsRegistry.unit.test.ts` |
| Names in History | Zeno: batched reverse lookup over Nym. Names in Zingo: from the downloaded list | Reverse lookup, then a forward check, and a name only when exactly one forward answer is the same address. Off by default | `__tests__/History.znsNames.unit.tsx`, `__tests__/reverseZns.unit.test.ts`, THREAT_MODEL section Names in History. The `resolve` request ran live against the testnet indexer from a laptop over clearnet on 20 Dec 2026 and returned the three names bought from the app; History with names was not recorded on a device |
| Search History by name | Zeno and Names in Zingo: History search by name | Search over the names History already shows. Nothing leaves the phone while the user types, and with names off the field says names are off | `__tests__/History.nameSearch.unit.tsx` › Tests that typing in the name search sends nothing over the network when names in History are on. No fetch, mixnet or SDK call. THREAT_MODEL row 151 |
| A saved contact wins over a ZNS name | Names in Zingo: a contact label always wins | A History row of a contact shows the contact, and its ZNS name is not searched | `__tests__/History.nameSearch.unit.tsx` › Tests that a payment to a saved contact is not found by its ZNS name when the row shows the contact. Only names History shows match. |
| Zcash.me profile on the review | Zeno: Confirm waits for a checkbox when the ZNS and Zcash.me addresses differ | Yes, Send waits for a tick. A mismatch names both short addresses, and the payment goes to the ZNS address | `__tests__/SendConfirm.zcashMe.flow.unit.tsx` › Tests that the send button waits for the tick when the Zcash.me profile holds another address. The note names both short addresses and the payment keeps the ZNS address. THREAT_MODEL row 152 |
| Fresh check of the name before the review | Not stated by either | The name of a contact and a typed name are resolved again past the cache. A name that moved puts the new address in the field and opens no review, and a name nobody holds stops the payment | `__tests__/zns.recheckContact.unit.test.ts`, `__tests__/Send.znsCheck.unit.tsx`, THREAT_MODEL row 150 |
| A Nym answer that differs from the clearnet one | Not stated by either | "Check again over Nym" on the review. A name nobody holds over Nym holds the send button until the tick | `__tests__/Confirm.nymRecheck.unit.tsx`, THREAT_MODEL row 143 |
| Look-alike names | Not stated by either | Letters from another alphabet, Latin look-alikes of saved and paid names and hidden characters are shown before any lookup | `__tests__/Send.nameInput.unit.tsx`, `__tests__/contactTwin.unit.test.ts`, `__tests__/confusable.unit.test.ts`, THREAT_MODEL rows 23, 60, 62 and 126 |
| What a payment memo means in History | Not stated by either | An AQ1 memo names the invoice or the donation, such as "Invoice payment · dukeni-almaty" | [docs/img/rc3-history-invoice-tag.png](img/rc3-history-invoice-tag.png), `__tests__/History.aq1Row.unit.test.ts` |
| A cut or oversized answer | Zeno: a 4 MiB cap on a streamed answer | A registry page over 64 KB fails the download as too large | `__tests__/znsRegistry.unit.test.ts` › Tests that a page over 64 KB fails the download as too large when the mixnet cuts the answer at its limit |

## Not in this fork

- Zafu and ZID: this fork has no Zafu or ZID integration.
- ZecAuth: this fork has no ZecAuth integration.
- Signed messages: the wallet reads no signed message and checks no signature.
- Message signing: the wallet signs no message with its keys.
- Zunker Post: this fork has no Zunker Post integration.
- The Shielded Messaging RFI: this fork adds no messaging beyond payment memos.
- Petitions to a name holder: this fork sends none. Zeno has them, per its README.
