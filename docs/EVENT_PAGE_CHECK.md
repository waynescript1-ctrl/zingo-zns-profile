# What the event pages ask for, item by item

Each idea, resource and criterion on the pages for Category II Identity and the Zingo × Zcash Name Service Challenge, with the state of this fork at `fb518d8` (19 Dec 2026). Done means the code, a test and the docs exist. Partly means some of the item exists, and the last column says which part. Every proof is a file in this repository.

## Category II Identity: ideas

| Item | Status | Proof | Why |
| --- | --- | --- | --- |
| Wallet authentication | Partly | [IDENTITY.md](IDENTITY.md#log-in-by-payment), `__tests__/payLogin.unit.test.ts` | A name holder logs in by paying back a challenge memo. Logic and a reference verifier with tests. No screen and no live service use it |
| Messaging interoperability | Not done | [COMPARISON.md](COMPARISON.md#not-in-this-fork) | The fork adds no messaging beyond payment memos |
| Private contact directories | Partly | Match names locally: `__tests__/localRegistry.lookups.unit.test.ts`, `__tests__/localRegistry.memoryOnly.unit.tsx`, `__tests__/Settings.localRegistry.unit.tsx`, [img/live-local-registry-settings.png](img/live-local-registry-settings.png) | The registry downloads to memory and names match on the phone. Settings shows its count and SHA-256 with Refresh now; a failed refresh leaves no registry (Jest only). It ran on one emulator from the unpublished APK of `5882a85`. The `rc3` APK lacks it, and a new release is pending |
| Recipient verification | Partly | `__tests__/SendConfirm.zcashMe.flow.unit.tsx` › Tests that the send button waits for the tick when the Zcash.me profile holds another address. The note names both short addresses and the payment keeps the ZNS address. [CONFIRM_SCREEN.md](CONFIRM_SCREEN.md) | ZNS and Zcash.me are checked before Review, and a mismatch holds Send until a tick. The Zcash.me warnings were not reached on a device. A testnet Review on the emulator showed the fresh-name card, and a QR label that names another address held Send until the tick ([BUILD_AND_TEST.md](BUILD_AND_TEST.md) steps 7 and 8) |
| Spam prevention | Partly | [IDENTITY.md](IDENTITY.md#memo-inbox-filter), `__tests__/inboxFilter.unit.test.ts` | A memo filter on a minimum payment or a saved name's reply-to address. History does not use it yet |
| Membership credentials | Partly | [IDENTITY.md](IDENTITY.md#name-standing-and-membership), `__tests__/nameStanding.unit.test.ts` | A group rule on the height of a name's current registration. No screen uses it yet |
| Pseudonymous reputation | Partly | [IDENTITY.md](IDENTITY.md#name-standing-and-membership), `__tests__/nameStanding.unit.test.ts` | Name age, paid-before count and Zcash.me verification, each with its source. The review does not show it yet |
| Payment-based authentication | Partly | [IDENTITY.md](IDENTITY.md#log-in-by-payment), `__tests__/payLogin.unit.test.ts` | Pay-to-enter and name-holder login by payment. Logic and a reference verifier with tests. No live service uses it |

## Category II Identity: resources

| Resource | Status | Proof | Why |
| --- | --- | --- | --- |
| Zafu Wallet and ZID | Not done | [COMPARISON.md](COMPARISON.md#not-in-this-fork) | No integration |
| ZecAuth | Not done | [COMPARISON.md](COMPARISON.md#not-in-this-fork) | No integration |
| Signed Messages | Partly | `__tests__/znsRecordSignature.unit.test.ts`, [MESSAGE_SIGNING.md](MESSAGE_SIGNING.md) | The wallet verifies Ed25519 signatures of the ZNS registry. It signs no message |
| Zunker Post | Not done | [COMPARISON.md](COMPARISON.md#not-in-this-fork) | No integration |
| Shielded Messaging RFI | Not done | [COMPARISON.md](COMPARISON.md#not-in-this-fork) | No messaging beyond payment memos |
| ZNS Resolver and SDK | Done | `zcashname-sdk` 0.12.0 in `package.json`, `__tests__/resolveZnsName.unit.test.ts`, [nym/RUN-ANDROID-2026-12-19.md](nym/RUN-ANDROID-2026-12-19.md) | Names resolve on Send, on the emulator over clearnet and over Nym |
| Zcash.me Directory | Done | `__tests__/zcashMeProfile.unit.test.ts`, `__tests__/SendConfirm.zcashMe.flow.unit.tsx` | The review compares the profile with the ZNS address |
| Nym × Zcash SDK | Done | [nym/RUN-ANDROID-2026-12-19.md](nym/RUN-ANDROID-2026-12-19.md), `scripts/verify-no-clearnet.sh` | `abraham.zec` resolved over Nym on an Android 14 emulator. No device traffic capture exists ([LIMITATIONS.md](LIMITATIONS.md)) |
| ZIP-321 | Done | `__tests__/Send.scanEntry.unit.tsx`, `__tests__/qrLabel.unit.test.ts` | The label of a scanned, pasted or linked request is checked against ZNS |
| Zcash Wallet SDKs | Not applicable | `binding-layer.json` | Zingo runs on zingolib |
| Zcash Testnet | Done | [RUN-TESTNET-2026-12-19.md](RUN-TESTNET-2026-12-19.md) | A testnet payment, tx `7001c619…b959cde7`, confirmed in 3 blocks (19 Dec). On 20 Dec three names registered from the app and 0.0001 TAZ paid to `zingopaytest.zec` over Nym, 3 confirmations ([NAME_REGISTRATION.md](NAME_REGISTRATION.md)) |

## Zingo × Zcash Name Service Challenge: ideas

| Item | Status | Proof | Why |
| --- | --- | --- | --- |
| Nym POST support in ZingoLib | Partly | `android/app/src/main/java/org/ZingoLabs/Zingo/MixnetHttp.kt`, [nym/README.md](nym/README.md) | The POST over Nym lives in the app's native layer. zingolib, its `mixnetFetch` included, is the upstream pin with no change |
| Reverse lookup in History over Nym | Partly | `__tests__/History.znsNames.unit.tsx`, `__tests__/reverseZns.unit.test.ts`, [FEATURES.md](FEATURES.md) | Reverse lookup with a forward check, over Nym when private lookups are on. On 20 Dec the same `resolve` request was sent live to the testnet indexer from a laptop over clearnet: `utest10d826…6g63c578` returned the three names bought from the app. The History screen with names was not recorded on a device |
| Profile verification on Zcash.me | Partly | `__tests__/SendConfirm.zcashMe.flow.unit.tsx`, `__tests__/Confirm.zcashMeAsk.unit.tsx` | A profile with another address holds Send until a tick. Never reached on a device |
| In-app name registration | Done on testnet | [NAME_REGISTRATION.md](NAME_REGISTRATION.md), `__tests__/Send.recipient.unit.tsx` › Tests that a name nobody holds names zcashnames.com as the place names are registered. The line is plain text with no press action. | Receive, Get a name registered `pavlodarzec2012.zec` (height 4,765,517), `tengecashier2012.zec` (4,765,523) and `almatyshop2012.zec` (4,765,549) on testnet on 20 Dec 2026. One purchase failed over Nym with no funds lost; fix `db246dd`. Not done on mainnet |
| Name-holder petitions | Not done | [COMPARISON.md](COMPARISON.md#not-in-this-fork) | Not built |
| Message signing and verified memos | Partly | `__tests__/znsRecordSignature.unit.test.ts`, [MESSAGE_SIGNING.md](MESSAGE_SIGNING.md) | The wallet verifies the registry operator's signature on a name record and a registration memo. The live indexers send no signature yet. The wallet signs no message |

## Zingo × Zcash Name Service Challenge: resources

| Resource | Status | Proof | Why |
| --- | --- | --- | --- |
| Viewing Key Signatures | Not done | [MESSAGE_SIGNING.md](MESSAGE_SIGNING.md#limits) | Read, not built. It needs an `ivk` signature in zingolib |
| Zingo PC | Not applicable | [../README.md](../README.md#this-fork-and-zeno) | This is a fork of Zingo mobile. Zeno, a Zingo PC fork, is compared there |
| Zingo Mobile | Done | This repository | The fork's base |
| ZingoLib | Done | `binding-layer.json`, `android/app/src/main/java/org/ZingoLabs/Zingo/NymTransportModule.kt` | Binding Layer 9.0.0 and its Nym proxy |
| Zcash Names (zcashnames.com) | Partly | `__tests__/resolveZnsName.unit.test.ts`, [NAME_REGISTRATION.md](NAME_REGISTRATION.md) | Names resolve. Registration is not built |
| Zcash Names Testnet | Done | `__tests__/resolveZnsName.unit.test.ts` › Tests that a name found on mainnet is asked again on testnet when the wallet changes network. Each network answers with its own address. [BUILD_AND_TEST.md](BUILD_AND_TEST.md) | A testnet wallet asks `light.zcash.me/zns-testnet`. On 20 Dec the emulator resolved `zingopaytest.zec` over Nym and paid it, and registered three names ([NAME_REGISTRATION.md](NAME_REGISTRATION.md)) |
| ZNS Resolver and SDK | Done | As in the Category II table | |
| Nym SDK | Done | As Nym × Zcash SDK above | |
| ZNS Mint | Done on testnet | [NAME_REGISTRATION.md](NAME_REGISTRATION.md) | The three testnet names were paid to the treasury that the SDK 0.19.0 source publishes, and the indexer's `events` list the claims. Nothing published ties that treasury to the mint's sealed key |
| Zcash.me Directory | Done | As in the Category II table | |
| Cake Wallet example | Not applicable | [CLAIMS_AUDIT.md](CLAIMS_AUDIT.md) | No Cake endpoint was confirmed, and the reference was removed |

## Criteria and the README template

| Item | Status | Proof | Why |
| --- | --- | --- | --- |
| Functionality | Partly | [../README.md](../README.md#what-is-proven-what-is-not) | Names resolved on the emulator, three testnet names registered from the app and a testnet payment to a ZNS name confirmed. The fresh-name card and the QR label check were seen on a testnet Review. The other review warnings are shown by Jest tests only |
| Use of Zcash | Done | ZNS, Zcash.me, Nym, ZIP-321, [RUN-TESTNET-2026-12-19.md](RUN-TESTNET-2026-12-19.md) | |
| Usefulness and creativity | Done | [FEATURES.md](FEATURES.md) | Name pins, look-alike rows, the request label check, the Zcash.me tick |
| Privacy and security | Done | [WHO_LEARNS_WHAT.md](WHO_LEARNS_WHAT.md), [THREAT_MODEL.md](THREAT_MODEL.md) | 166 statements, 163 of them checked by a Jest test. No device traffic capture exists |
| Code and docs | Done | [BUILD_AND_TEST.md](BUILD_AND_TEST.md), `scripts/verify-from-clone.sh` | 477 suites and 4244 tests pass at `866c9d9` (latest full run), `tsc` 0 errors, `eslint` 0 errors and 14 warnings |
| README sections 1 to 7 | Done | [../README.md](../README.md#1-team) | |
| Existing work, AI assistance, license | Done | [../README.md](../README.md#existing-work-and-ai-assistance), [TIMELINE.md](TIMELINE.md), `LICENSE` | |
| Video | Partly | [zcashme-check/video/zingo-zcashme-check.mp4](zcashme-check/video/zingo-zcashme-check.mp4) | A 76-second video with subtitles exists. The final video is pending |
| GitHub link and commit hash | Done | This repository | |
