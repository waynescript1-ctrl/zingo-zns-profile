# Zingo × ZNS: pay a name, checked before you send

**A fork of the Zingo Android wallet for anyone who pays a Zcash name.** Pay `alice.zec` instead of a 140-character address, see whether the name still points where it did when you last paid and what its Zcash.me profile says, and, with two settings that are off by default, keep the name server from learning who looked a name up (Nym) or which name it was (match names on the phone). [What each server learns](#privacy-of-name-lookups).

**Proven today**
- **Three names registered from the app on testnet** (Android emulator, 20 Dec 2026, Receive → Get a name → Send through NYM): `pavlodarzec2012.zec` [`bdf64e68…a38372`](https://testnet.cipherscan.app/tx/bdf64e68cd4fb43a1cef9c72fc462bcec21fca75b0e25bf457b00f4027a38372) (4,765,517), `tengecashier2012.zec` [`e857f5f2…8d9c12`](https://testnet.cipherscan.app/tx/e857f5f28eed68a2791403e5cbf766bedc872185b2afc8ec09a0521f498d9c12) (4,765,523), `almatyshop2012.zec` [`acedc6dc…056d22`](https://testnet.cipherscan.app/tx/acedc6dc043c77bb6b21beaaace3445df3cd4a1a30e3537c82bdfd4d02056d22) (4,765,549).
- **Mainnet, on the emulator:** Zingo received 0.0003 ZEC through a ZIP-321 QR, transaction `1d79a2…1c3d0d` (only the prefix and suffix the app shows were recorded, so there is no explorer link). `aaron.zec` resolved over Nym on mainnet.
- **4283 Jest tests pass** (479 suites at `dad8e74`), `tsc` 0 errors. A test shows that with Match names locally no request carries the looked-up name or address (`__tests__/znsRegistry.noLeak.unit.test.ts`); that mode ran once on the emulator over Nym (439 names).

**Try it in 2 minutes**
1. Download `zingo-rc5-4f7bd43-arm64.apk` from [build-weekend-2026-rc5](https://github.com/waynescript1-ctrl/zingo-zns-profile/releases/tag/build-weekend-2026-rc5) (arm64, Android 9+, debug-signed); `shasum -a 256` gives `ee1ca84b0fed81ffd03a007e2863c5a1ed0843bf2e07e3eb04bf3c7a3f61d562`.
2. `adb install zingo-rc5-4f7bd43-arm64.apk`, create a new wallet (no funds needed), open Send and type `aaron.zec`: the row shows its address.
3. Type `аaron.zec` with a Cyrillic `а`: "Letters from another alphabet", and nothing is looked up.
4. Settings → Privacy & Security → Private lookups (Nym) on, type the name again: "via Nym" (the first lookup can take about 40 s). [All steps](#try-it-in-2-minutes).

**Upstream PR:** the name record signature check is open as [zingolabs/zingo-mobile#2053](https://github.com/zingolabs/zingo-mobile/pull/2053).

**Submitted to** Category II Identity and the Zingo × Zcash Name Service Challenge: [Challenge items](#challenge-items-status) · [Category II ideas](#category-ii-ideas-status) · [Existing work and AI assistance](#existing-work-and-ai-assistance) · [8. Demo](#8-demo)

<div align="center">

A fork of the Zingo Android wallet that checks a Zcash Name Service (ZNS) name before you pay it.

<img src="docs/img/readme/hero.jpg" width="100%" alt="Zingo × ZNS: a typed or scanned name, the ZNS lookup over Nym, the Zcash.me check, Review, then Send or stop">

[Live on testnet](#live-on-testnet) · [Try it in 2 minutes](#try-it-in-2-minutes) · [Team](#1-team) · [Description](#2-project-description) · [Zcash Integration](#3-zcash-integration) · [Installation](#4-installation) · [Running](#5-running-the-project) · [Testing](#6-testing) · [Limitations](#7-project-limitations) · [Demo](#8-demo) · [What is proven](#what-is-proven-what-is-not) · [How to verify](#how-to-verify-our-claims)

</div>

**The problem:** Zingo resolves names such as `alice.zec` to an address. One name can belong to two different people across ZNS and Zcash.me.

**What we built:** the review shows the Zcash.me profile with the same name. It warns when the name now points to a different address from the one you paid last time. It stops look-alike names before any lookup. It can send the name lookups over the Nym mixnet with no clearnet fallback.

## Privacy of name lookups

Three modes, set in Settings; the second and third are off by default, so out of the box the ZNS indexer sees every name typed into Send.

- **Default (clearnet).** Each typed name goes to the ZNS indexer `light.zcash.me`, which sees the name and the phone's IP; the phone's network sees DNS and TLS to it. Answers are kept in memory for 5 minutes, and the lookup right before a payment always asks again (`app/uris/resolveZnsName.ts`).
- **Private lookups (Nym).** The same requests travel the Nym mixnet through the app's native proxy (`app/uris/lookupRoute.ts`); a request the mixnet cannot carry fails and is never retried over clearnet. The indexer still sees the name, from a Nym exit's IP; the Nym gateway sees the phone's IP, the exit the host and the size and timing of the TLS stream. Shown by Jest tests with a mocked network and by emulator runs; no capture of device traffic backs it.
- **Match names locally.** The wallet downloads the whole registry in pages of 100 into memory, never to storage, and matches typed names and History addresses on the phone (`app/uris/znsRegistry.ts`). The indexer learns that the registry was downloaded and from which IP (a Nym exit with both settings on), not which name or address was looked up (`__tests__/znsRegistry.noLeak.unit.test.ts`). The copy is fetched again after 5 minutes, and before a payment when older than 1 minute; it is cleared when the wallet screen closes. A failed download fails the lookup and never falls back to asking by name. A registry over 40 pages (4,000 names) is refused. Settings shows the count and the SHA-256 of the copy in memory, with a Refresh now button that downloads it again; a refresh that fails leaves no registry, so lookups stay closed (Jest tests in `__tests__/Settings.localRegistry.unit.tsx`, not run on a device). Ran once on the emulator over Nym, 439 mainnet names, from an APK that was not published.
- **Nym only (off by default).** A switch next to Private lookups: no forward lookup, reverse lookup or registry download goes direct. With Private lookups off or the mixnet unavailable, the lookup fails with a message and Send stays blocked; there is no fallback to clearnet. Tested in Jest, not on a device (`__tests__/nymOnly.unit.test.ts`).
- **Record signatures, in all three modes.** Every forward lookup passes the indexer's record through one gate before its address reaches Send or the review (`app/uris/znsRecordGate.ts`): a record that carries a signature must verify against the operator key pinned for its network, or the row says the signature does not verify and paying by name stops. A refused record is not cached and is not asked again on another route, and the re-check right before sending refuses it too. On 20 Dec 2026 neither indexer served signatures (no `signature` in `resolve` records, no operator key in `status`), so no key is pinned: every live record is unsigned and is still the indexer's word, and a record that does carry a signature is refused as unverifiable. Merkle proofs are not checked in lookups, since the indexers send none. Shown by Jest tests with zcashname-sdk vectors (`__tests__/znsRecordGate.unit.test.ts`), not by a live signed record.

In every mode: on mainnet the Zcash.me check sends the bare username to `zcash.me` (over Nym when that is on), the amount and the memo reach no name server, and the wallet server (lightwalletd) learns nothing about names. Row by row: [docs/WHO_LEARNS_WHAT.md](docs/WHO_LEARNS_WHAT.md).

## Live on testnet

20 Dec 2026, Android emulator. Three ZNS names were bought from the app through Receive, Get a name and Send through NYM:

| Name | Height | Claim txid (indexer) | Explorer (testnet) |
| --- | --- | --- | --- |
| `pavlodarzec2012.zec` | 4,765,517 | `bdf64e68cd4fb43a1cef9c72fc462bcec21fca75b0e25bf457b00f4027a38372` | [CipherScan](https://testnet.cipherscan.app/tx/bdf64e68cd4fb43a1cef9c72fc462bcec21fca75b0e25bf457b00f4027a38372) |
| `tengecashier2012.zec` | 4,765,523 | `e857f5f28eed68a2791403e5cbf766bedc872185b2afc8ec09a0521f498d9c12` | [CipherScan](https://testnet.cipherscan.app/tx/e857f5f28eed68a2791403e5cbf766bedc872185b2afc8ec09a0521f498d9c12) |
| `almatyshop2012.zec` | 4,765,549 | `acedc6dc043c77bb6b21beaaace3445df3cd4a1a30e3537c82bdfd4d02056d22` | [CipherScan](https://testnet.cipherscan.app/tx/acedc6dc043c77bb6b21beaaace3445df3cd4a1a30e3537c82bdfd4d02056d22) |

The txids and heights come from `events` of the testnet indexer. On 20 Dec 2026 we looked up each txid in the CipherScan testnet API (`https://api.testnet.cipherscan.app/api/tx/<txid>`): all three are mined, at exactly the heights in the table (4,765,517, 4,765,523 and 4,765,549). Wallet payments: [What is proven](#what-is-proven-what-is-not), [docs/NAME_REGISTRATION.md](docs/NAME_REGISTRATION.md).

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/img/readme/review-via-nym.png" width="260" alt="Review of the almatyshop2012.zec registration payment on testnet: 0.02773807 TAZ, the ZNS claim memo, Send through NYM"></td>
    <td align="center" width="33%"><img src="docs/img/readme/sent-3-blocks.png" width="260" alt="Sent: 0.02772435 TAZ to utest1...a09s0r, confirmed in 3 blocks"></td>
    <td align="center" width="33%"><img src="docs/img/readme/get-a-name-is-yours.png" width="260" alt="Get a name on Receive: tengecashier2012.zec and pavlodarzec2012.zec are yours, zingokazakh2012.zec waiting for a block"></td>
  </tr>
  <tr>
    <td align="center"><sub>Review: the claim memo, sent through NYM</sub></td>
    <td align="center"><sub>Sent, confirmed in 3 blocks</sub></td>
    <td align="center"><sub>Get a name: "is yours"</sub></td>
  </tr>
</table>

The other runs:

- A payment of 0.0001 TAZ to the name `zingopaytest.zec`, looked up and sent over Nym, confirmed in 3 blocks at about 13:00. Its wallet payment id was not recorded.
- One send failed over Nym with a transport timeout, with no funds lost. It exposed a bug, fixed the same day (`db246dd`).
- Mainnet: Zingo received 0.0003 ZEC through a ZIP-321 QR, transaction `1d79a2…1c3d0d`.

To repeat these runs: [docs/HOW_TO_REPEAT.md](docs/HOW_TO_REPEAT.md).

**Not proven:** nothing ran on a physical phone, iOS was not built, and no capture of device traffic backs the Nym route. Most review warnings ran only in Jest tests. Full list: [What is proven, what is not](#what-is-proven-what-is-not).

## Try it in 2 minutes

1. Download `zingo-rc5-4f7bd43-arm64.apk` from the pre-release [build-weekend-2026-rc5](https://github.com/waynescript1-ctrl/zingo-zns-profile/releases/tag/build-weekend-2026-rc5) (arm64, 90,412,251 bytes). Check it with `shasum -a 256`: `ee1ca84b0fed81ffd03a007e2863c5a1ed0843bf2e07e3eb04bf3c7a3f61d562`.
2. Install it with `adb install zingo-rc5-4f7bd43-arm64.apk` or open the file on the phone.
3. Create a new wallet. No funds are needed.
4. Open Send and type `aaron.zec`. After a short pause the row shows the address the name points to.
5. Type `аaron.zec` with a Cyrillic `а`. The row says "Letters from another alphabet" and nothing is looked up.
6. Settings → Privacy & Security → Private lookups (Nym) on, then type the name again. The row adds "via Nym". The first lookup can take about 40 s.
7. To buy a name (rc5 can register one; needs a testnet wallet with about 0.03 TAZ): Receive → Get a name, type a free name, then Send through NYM. After a block the sheet says "<name>.zec is yours. It is saved in Contacts." This is how the three names above were bought.

The rc5 APK is a prod release build of `4f7bd43` (`assembleProdRelease`, arm64-v8a, signed with the debug key). It adds the fix `709ca21` over rc4; the later fix `95082f6` is not in it. The rc5 APK is about 42 commits behind this branch. It does NOT include the signature check on name records, the Nym-only mode, signed payment requests or the look-alike guard that names the blocked character; those are in source and Jest tests only. On 20 Dec 2026 it installed on the emulator with `Success`; its first screen was not captured. The [rc4](https://github.com/waynescript1-ctrl/zingo-zns-profile/releases/tag/build-weekend-2026-rc4) APK, a build of `3e18bb8` with Get a name and the fix `db246dd` (SHA-256 `58f42cb8df46a0b9fae3cb458e9c30b2b24daf995d1c4cdd4a01b20669444b43`), is the one checked on the emulator on 20 Dec 2026: it opens, the PIN unlock works, and Get a name lists the three testnet names as "is yours". It was not run on a real phone. The older [rc3](https://github.com/waynescript1-ctrl/zingo-zns-profile/releases/tag/build-weekend-2026-rc3) is a build of `da5fc83`, without Get a name. Building from source is in [docs/BUILD_AND_TEST.md](docs/BUILD_AND_TEST.md).

## About this fork

A fork of [zingolabs/zingo-mobile](https://github.com/zingolabs/zingo-mobile) for Zcash Build Weekend ([buildz.cash](https://buildz.cash)), challenge "Integrating Zcash Names into Zingo". The README of the original app is kept in [docs/UPSTREAM_README.md](docs/UPSTREAM_README.md).

> **What is hidden:** the amount and the memo never reach the name servers, and a paid address reaches the ZNS indexer only with Show names in history on. With Private lookups (Nym) on, the servers see a Nym exit in place of your IP address.\
> **What anyone can check:** where ZNS says a name points, what the Zcash.me profile with the same name says about that address, and whether the name moved to another address since your last payment.\
> **Why both:** [docs/ACCOUNTABLE_PRIVACY.md](docs/ACCOUNTABLE_PRIVACY.md).

![The path of one donation in five steps; step 3 is Zingo × ZNS](docs/path-of-money.svg)

Step 3 of the path of one donation: a payer is sure the name leads to the real recipient. The other steps are separate submissions ([docs/PIPELINE.md](docs/PIPELINE.md)). The picture is copied from the Ashyq Qor repository (`docs/path-of-money.svg` at `1c78994`, MIT) and holds no addresses.

<table>
  <tr>
    <td align="center" valign="top" width="45%"><img src="docs/img/zns-name-lookup-4x.gif" width="270" alt="aaron.zec typed on Send and looked up over Nym, on an Android emulator"></td>
    <td align="center" valign="top" width="55%"><img src="docs/img/zcashme-review-notes.gif" width="360" alt="The four Zcash.me notes of the review screen: verified, listed, another address, no answer"></td>
  </tr>
  <tr>
    <td align="center"><sub>Android emulator, mainnet, 4× speed: aaron.zec looked up over Nym</sub></td>
    <td align="center"><sub>The four Zcash.me notes of the review screen, rendered in Storybook (web), from the <a href="docs/zcashme-check/video/zingo-zcashme-check.mp4">76-second video</a> at 0:28.6–0:48.0</sub></td>
  </tr>
</table>

## 1. Team

| Name | Role |
| --- | --- |
| Begzat Amangeldi (Wayne) | Developer. Solo entry |

Commits signed "Wayne (laptop)" come from the same author on a second computer.

## 2. Project Description

On mainnet, the review shows one Zcash.me note:

| Situation | What the review shows |
| --- | --- |
| The profile holds the payment address and Zcash.me verified it | "Zcash.me: Alice (@alice) verified this address", with up to four profile links as text |
| The profile holds the payment address, not verified | The profile lists this address, and Zcash.me has no verification for it yet |
| The profile holds another address | A warning that the name may belong to two people. The payment goes to the ZNS address |
| Zcash.me did not answer in time (5 s, 30 s over Nym) | A muted caption |
| No Zcash.me profile with that name | Nothing |

The payment always goes to the address ZNS returned. The other checks:

- A name with a letter from another alphabet, or one that reads like a saved or paid name (`rnaria` with `maria` saved), shows a row under the field and reaches no registry.
- After each payment to a name Zingo pins the address and the registration. When the name later points elsewhere or was registered again, the review waits for a tick.
- The label of a scanned, pasted or linked `zcash:` request that names a ZNS name is checked against ZNS, and Review waits for a tick unless it matches.
- Private lookups (Nym) send the ZNS and Zcash.me requests over the mixnet. A lookup the mixnet cannot carry fails and is never retried over clearnet.
- Within a minute after Zingo copied an address, a paste of a different address shows a red row, and Review waits for a tick.
- When a name or a request label was involved, the review lists what was checked. A note lists what this payment makes public. Four words from the address can be read over the phone.
- Check my name on Receive tells the owner of a name where ZNS and Zcash.me send payments for it.
- When Check my name finds the name on the shown address, Receive can share a `zcash:` link with that address and the name as its label, the same request as the QR. Without that answer the action is absent.

Every check, with its code and tests: [docs/FEATURES.md](docs/FEATURES.md). Screens, request flow and design notes: [ZCASHME_PROFILE_CHECK.md](ZCASHME_PROFILE_CHECK.md). Each privacy and security statement with its test: [docs/THREAT_MODEL.md](docs/THREAT_MODEL.md). Nine upstream defects in the request parser and the name path, each with a failing test, are fixed here: [docs/UPSTREAM_BUGS.md](docs/UPSTREAM_BUGS.md).

The record signature check is open upstream as [zingolabs/zingo-mobile#2053](https://github.com/zingolabs/zingo-mobile/pull/2053): `znsRecordSignature.ts` and `znsRecordGate.ts` on upstream `dev`, with the Send row, the re-check before the review and their tests.

[![Zingo · Zcash.me profile check](docs/zcashme-check/video/poster.jpg)](docs/zcashme-check/video/zingo-zcashme-check.mp4)

[76-second video](docs/zcashme-check/video/zingo-zcashme-check.mp4) with subtitles in [English](docs/zcashme-check/video/zingo-zcashme-check.en.srt), [Kazakh](docs/zcashme-check/video/zingo-zcashme-check.kk.srt) and [Russian](docs/zcashme-check/video/zingo-zcashme-check.ru.srt).

## 3. Zcash Integration

| What | Version | Where it is set |
| --- | --- | --- |
| zingolib (Rust wallet and Nym proxy, as a prebuilt Binding Layer) | `org.zingolabs:zingo-binding-layer:9.0.0-1b088d2c63fb798e` | [`binding-layer.json`](binding-layer.json) |
| zcashname-sdk (ZNS resolver) | 0.12.0 | [`package.json`](package.json) |
| React Native | 0.81.6 | [`package.json`](package.json) |

The ZNS indexer (`light.zcash.me`) receives the name, and zcash.me the bare username. Both see the phone's IP address, or a Nym exit's with Private lookups on. The amount and the memo reach neither. A paid address reaches the indexer only with Show names in history on. The wallet, the transaction and the payment over Nym are upstream Zingo. Servers, timeouts, caches and what stays on the phone: [docs/INTEGRATION.md](docs/INTEGRATION.md). Who sees what over Nym: [docs/nym/README.md](docs/nym/README.md).

**One network per wallet, not per build.** The same APK opens mainnet and testnet wallets. The server's chain decides the network. With a remote server, a wallet file on another chain is not opened. Zingo shows "This wallet is on {net}" with a Switch button (`walletChainMismatch` and its use in [`app/LoadingApp/LoadingApp.tsx`](app/LoadingApp/LoadingApp.tsx), tested in `__tests__/LoadingApp.walletChain.test.tsx`). Name lookups follow that chain: `networkOf` in [`app/uris/resolveZnsName.ts`](app/uris/resolveZnsName.ts) maps mainnet and testnet to their ZNS networks, whose indexers are `/zns-mainnet` and `/zns-testnet` in [`app/uris/znsRpc.ts`](app/uris/znsRpc.ts), and Regtest to no lookup.

<a id="who-sees-what"></a>

### Who learns what

| Party | Private lookups off | Private lookups on (Nym) | Match names locally on (one emulator run over Nym, Jest tests) |
| --- | --- | --- | --- |
| ZNS indexer (`light.zcash.me`) | The name, or a paid address with Show names in history on, and the phone's IP | The same, with a Nym exit's IP | That the registry was downloaded, and the phone's IP or, with private lookups on, a Nym exit's IP. No name or address |
| `zcash.me` | The name, when the profile check runs, and the phone's IP | The name and a Nym exit's IP | As in the other two columns |
| Nym gateway and exit | Nothing | The gateway sees the phone's IP. The exit sees the host and the timing and size of the TLS stream | As in the column of the private lookups setting |
| The phone's network | DNS and TLS to both hosts | Traffic to a Nym gateway | As in the column of the private lookups setting |
| Wallet server (lightwalletd) | Nothing about names | Nothing about names | Nothing about names |

The forward and reverse lookups row by row, with the code behind each row: [docs/WHO_LEARNS_WHAT.md](docs/WHO_LEARNS_WHAT.md). Match names locally is the third mode there.

Get a name on Receive, from [docs/NAME_REGISTRATION.md](docs/NAME_REGISTRATION.md), `app/uris/znsRegister.ts`, `app/uris/znsRegisterLookup.ts` and `screens/Receive/components/BuyName.tsx`:

| Party | What it sees when the wallet buys a name |
| --- | --- |
| ZNS mint (`zcashme/zns-mint`) | The memo `ZNS:claim:<term>:<name>:<ua>`, read with the registry's viewing key. The name and the wallet's address go into the public registry by design |
| ZNS indexer (`light.zcash.me`) | The `status` request, the fresh lookup of the typed name and, after a block, the lookup of each paid name. These travel the route of the lookup table above |
| Nym gateway and exit | With Private lookups on, the same requests as the indexer and, on testnet, the price requests to CoinGecko and Coinbase. On 20 Dec 2026 one send through NYM failed with a transport timeout and no funds lost |
| Wallet server (lightwalletd) | The payment to the treasury as a shielded transaction. What it sees of a send through NYM: not checked |
| `zcash.me` | No request. The three files above send none |

## 4. Installation

The APK is in [Try it in 2 minutes](#try-it-in-2-minutes). From source, with Node from `.nvmrc` and Yarn 1:

```sh
git clone https://github.com/waynescript1-ctrl/zingo-zns-profile.git
cd zingo-zns-profile
npx yarn@1.22.22 install --ignore-engines
```

This one line works on a fresh clone with no Yarn installed and on Node 20 or newer. With Node 24.22.0 from `.nvmrc` (`nvm install`; nvm-windows: `nvm install 24.22.0 && nvm use 24.22.0`) the `--ignore-engines` flag is not needed.

Node 24.22.0 (`.nvmrc`) is what the runs below used; `package.json` asks for Node 22.13.0 or newer. With an older Node, `yarn` stops on the `engines` check; `yarn --ignore-engines` installs anyway and the Jest suites pass on Node 20.19.5 too. No Yarn installed: `npx yarn@1.22.22`.

The Android prerequisites (JDK, SDK, NDK, `ccache`) and the gitignored swapKit stub are described in [docs/BUILD_AND_TEST.md](docs/BUILD_AND_TEST.md).

## 5. Running the Project

```sh
yarn start                    # Metro bundler
yarn android:prod             # builds prodDebug and installs it on a running emulator or device
yarn storybook:web            # http://localhost:6006, no wallet needed
```

## 6. Testing

```sh
npx jest                      # 479 suites, 4283 tests pass at dad8e74
npx tsc --noEmit
npx eslint .                  # 0 errors, 14 warnings in upstream files
```

Expected: every suite passes, `tsc` reports no errors, and `eslint` reports 0 errors. A symlinked `node_modules` breaks some snapshot suites ([Known issues](#known-issues)). The suites for this entry, the Storybook stories and the manual steps: [docs/BUILD_AND_TEST.md](docs/BUILD_AND_TEST.md).

### Check it in 5 minutes (no phone needed)

Three screens from emulator runs: [`aaron.zec` over Nym on mainnet](docs/img/rc3-mainnet-aaron-lookup.png), [the testnet payment confirmed in 3 blocks](docs/img/testnet-b5-zingo-sent.png) and [History labelling the paid invoice](docs/img/rc3-history-invoice-tag.png). The earlier [76-second video](docs/zcashme-check/video/zingo-zcashme-check.mp4) shows the review.

In a clone after `yarn install`:

```
bash scripts/verify-no-clearnet.sh
bash scripts/count-own-tests.sh     # about 3.5 minutes, prints only at the end
npx jest __tests__/Send.nameInput.unit.tsx __tests__/SendConfirm.zcashMe.flow.unit.tsx __tests__/Confirm.znsPin.unit.tsx __tests__/znsRegistry.unit.test.ts __tests__/localRegistry.lookups.unit.test.ts __tests__/znsRegister.unit.test.ts __tests__/BuyName.unit.tsx
```

| Command | What you see | Recorded |
| --- | --- | --- |
| `bash scripts/verify-no-clearnet.sh` | A PASS/FAIL line for each of 10 Jest suites and the pcap reader self-test, then `RESULT: PASS` | at `d17d59c` |
| `bash scripts/count-own-tests.sh` | `Test files now: 475`, `Test files added after upstream: 139`, `it/test call sites now: 3226` | at `6f13e33` |
| `npx jest` with the seven suites | `Test Suites: 7 passed, 7 total` | in the full run at `977ab7c`, which held all seven |

The first command runs the lookup code with a mocked network. The second counts from git and runs no test. The third covers look-alike names, what Zcash.me receives, the moved-name warning and Match names locally. What these show and what they leave open: [What is proven, what is not](#what-is-proven-what-is-not), [docs/WHO_LEARNS_WHAT.md](docs/WHO_LEARNS_WHAT.md), [docs/CLAIMS_AUDIT.md](docs/CLAIMS_AUDIT.md).

Check it yourself: `npm run test:scenarios` runs the 25 suites behind [docs/SCENARIOS.md](docs/SCENARIOS.md), a table of hard cases (a moved name, an indexer that lies, Nym turned off, a request for several payments, a name or an address in capitals) with what Zingo does in each. On 20 Dec 2026 it printed `Test Suites: 25 passed, 25 total` and `Tests: 500 passed, 500 total`.

#### If it does not run

<details>
<summary>Node, Yarn and Android build requirements</summary>

- Node from `.nvmrc` (24.22.0); `package.json` requires `>=22.13.0`. Run `nvm install` in the clone (nvm-windows does not read `.nvmrc`: `nvm install 24.22.0 && nvm use 24.22.0`). On an older Node, `yarn --ignore-engines`.
- `scripts/verify-no-clearnet.sh` needs bash and Python 3 (`python3`; on Windows `py` or `python`, which the script finds itself).
- Use Yarn 1 (`yarn@1.22.22` in `packageManager`). `yarn` also writes the placeholder `app/swap/swapKitSecrets.ts`. If that file is missing, run `node scripts/generate-swapkit-secrets.js`.
- The three commands need only Node and Yarn. An Android build also needs OpenJDK 18, Platform API 36, Build-Tools 35.0.0, NDK 28.2.13676358, CMake, `ccache` on `PATH`, `ANDROID_HOME` and `JAVA_HOME`.
- Gradle starts with `-Xmx4g` (`android/gradle.properties`). The emulator needs an AVD with API 30 or higher for the CPU: `arm64-v8a` on Apple Silicon, `x86_64` elsewhere.
- The full list is in [docs/BUILD_AND_TEST.md](docs/BUILD_AND_TEST.md).

</details>

## 7. Project Limitations

### Incomplete features

- Nothing ran on a physical phone, and iOS was not built. iOS has no mixnet request, and Settings hides the switch there.
- The Zcash.me check, Check my name and the address book lines run on mainnet only.
- A re-registration of a name never happened on mainnet during the work. Its warning ran as Jest tests with a mocked indexer.
- Name renewal and moving a name to another address ran in Jest tests only. Name-holder petitions were not built.

### Known issues

- By default both lookups go over clearnet. Private lookups (Nym) is off by default.
- The Latin look-alike check knows only the names on this phone.
- The first lookup over Nym can take about 40 s, and one send over Nym failed with a transport timeout ([Found and fixed on 20 Dec 2026](#found-and-fixed-on-20-dec-2026)).
- A checkout that symlinks `node_modules` fails the snapshot suites that record a `testUri` path.
- Name lookups still take the indexer's word for live records. Every lookup verifies a record's operator Ed25519 signature when the record carries one and refuses it when it does not verify (`app/uris/znsRecordGate.ts`), but the live indexers send no signatures and publish no operator key, so today's records pass unsigned. Lookups do not check Merkle proofs (`app/uris/znsRecordSignature.ts` can; the indexers send none). A name is what its holder registered: the wallet shows where it points now, and the Zcash.me check and the re-check before paying catch a name that moved.

All limitations and known issues: [docs/LIMITATIONS.md](docs/LIMITATIONS.md).

## 8. Demo

- **Video:** https://t.me/zcashkz/595/1743 (2-minute demo)
- **APK:** [build-weekend-2026-rc5](https://github.com/waynescript1-ctrl/zingo-zns-profile/releases/tag/build-weekend-2026-rc5) (arm64, debug-signed); steps in [Try it in 2 minutes](#try-it-in-2-minutes).
- **Recorded runs:** the three names bought on testnet with their claim txids in [Live on testnet](#live-on-testnet).

## What is proven, what is not

**Direct and reverse lookup, live (20 Dec 2026).** The same JSON-RPC requests the app sends (`app/uris/znsRpc.ts`: `resolve` with a name, and `resolve` with an address and `limit: 5` for the reverse index) were sent to the testnet indexer `https://light.zcash.me/zns-testnet` from a laptop over the open internet, not over Nym:

| Query | Answer |
|---|---|
| `pavlodarzec2012` (direct) | `utest10d826…6g63c578`, claim `bdf64e68…a38372`, height 4,765,517 |
| `utest10d826…6g63c578` (reverse) | `almatyshop2012`, `pavlodarzec2012`, `tengecashier2012`: the three names bought from the app, each with its claim txid and height |

In the app the direct lookup runs in Send (recorded on the emulator: typing `zingopaytest.zec` shows its address, "via Nym"). The reverse lookup feeds the names shown in History; that screen was not recorded on 20 Dec.

Proven:

- A typed ZNS name resolved to its address on Send in an Android 14 emulator, over clearnet and over Nym (commit `803cf92`, 19 Dec 2026): [docs/nym/RUN-ANDROID-2026-12-19.md](docs/nym/RUN-ANDROID-2026-12-19.md).
- A name with a letter from another alphabet shows "Letters from another alphabet" and asks no registry: `__tests__/Send.nameInput.unit.tsx`.
- A Zcash.me profile that holds a different address from the ZNS one shows a warning with both short addresses and holds Send until the tick. The payment keeps the ZNS address: `__tests__/SendConfirm.zcashMe.flow.unit.tsx`.
- A name that now points to a different address from the one paid last time shows the pin warning on the review: `__tests__/Send.znsCheck.unit.tsx`, `__tests__/Confirm.znsPin.unit.tsx`.
- No Zcash.me request carries the payment address, the amount or the memo: `__tests__/SendConfirm.zcashMe.flow.unit.tsx`.
- A scanned, pasted or linked payment request gets the same label check and AQ1 line, and a scan sends no name lookup before the user asks: `__tests__/Send.scanEntry.unit.tsx`.
- A scanned or pasted request for several payments (ZIP 321 `address.1`, `address.2`) is refused whole with "This request pays several addresses". To and the amount keep what they held: `__tests__/Send.scanEntry.unit.tsx`, `__tests__/parseZcashURI.test.ts`.
- A release build of `4a9245e` on an Android emulator with a testnet wallet opened the Ashyq Qor fund's donation link (path step 3): a shielded unified address, 0.002 TAZ, the line "Donation to auyl-mektep · donor code 115X5DVS", and "Check by voice" words on the review. The payment was cancelled there: [docs/RUN-TESTNET-2026-12-19.md](docs/RUN-TESTNET-2026-12-19.md).
- The same build paid a shop invoice from the Unstoppable cashier through Review and Confirm over Nym. The first try failed with "no TAZ left your wallet" and History listed it as Failed. The second was confirmed in 3 blocks (tx `7001c619…b959cde7`), and the cashier marked the order Paid.

  <img src="docs/img/testnet-b3-zingo-review.png" width="230" alt="Review of invoice #8 on the emulator: Send through NYM, check words elbow robot garage yacht"> <img src="docs/img/testnet-b5a-zingo-nym-timeout.png" width="230" alt="First try: Couldn't send it, no TAZ left the wallet"> <img src="docs/img/testnet-b5-zingo-sent.png" width="230" alt="Second try: Sent, confirmed in 3 blocks">

  Review over Nym, the first try failed with no TAZ spent, the second confirmed as tx `7001c619…b959cde7` (emulator, testnet, build `4a9245e`).
- The `rc3` APK on the testnet emulator shows the cashier's invoice #8 link as "Invoice #8 · 300 ₸ · dukeni-almaty · invoice code E7G2V9F5".
- The `rc3` History labels the paid invoice "Invoice payment · dukeni-almaty" ([screen](docs/img/rc3-history-invoice-tag.png)).
- The `rc3` APK on the emulator, mainnet Wallet 1, private lookups on: `aaron.zec` typed in Send resolved over Nym and showed "aaron.zec · Not in your contacts · u12zsp...a7s5td · via Nym" ([screen](docs/img/rc3-mainnet-aaron-lookup.png)). Review stayed disabled because the wallet holds 0.0 ZEC.
- Match names locally (Settings, off by default) matches typed names and History addresses against the registry downloaded to memory, and no request carries the name or the address. The download goes over Nym only when private lookups are on, fails closed and is never written to storage: `__tests__/localRegistry.lookups.unit.test.ts`, `__tests__/znsRegistry.unit.test.ts`, `__tests__/localRegistry.memoryOnly.unit.tsx`. These are Jest tests with a mocked indexer.
- 19 Dec 2026, `5882a85`: Match names locally over Nym on the emulator.

  <details><summary>The run step by step</summary>

  On 19 Dec 2026 an APK built from `5882a85` (prod release, arm64, SHA-256 `16f79c30…97885352`, not published) ran on the Android emulator. It used mainnet Wallet 1, with Private lookups (Nym) and Match names locally on. The first lookup of `aaron.zec` on Send downloaded the registry: "Looking it up…" for about 20 s, then "Not in your contacts · u12zsp...a7s5td · via Nym". Settings then showed "439 names in memory, downloaded over Nym. SHA-256 1b9efb1b6f9ba737". The counters read "ZNS indexer: 5, over Nym: 5" and "zcash.me: 0, over Nym: 0": five pages of 100 for 439 names. From the tap on Send to the return to Settings took 39 s, navigation included. The app then went through its lock screen and was unlocked, with the process kept. Settings said "The registry downloads at the first name lookup." The lock screen leaves the wallet screen, and its unmount clears the registry (`componentWillUnmount` in `app/LoadedApp/LoadedApp.tsx`). A second lookup of `aaron.zec` downloaded it again: the same SHA-256 `1b9efb1b6f9ba737`, 439 names, and the counters at "ZNS indexer: 10, over Nym: 10", "zcash.me: 0". Two downloads of 5 requests each, all over Nym by the app's own counter ([Send](docs/img/live-local-registry-send.png), [cleared](docs/img/live-local-registry-cleared.png), [second download](docs/img/live-local-registry-settings.png)). No capture backs the counters.

  </details>
- 19 Dec 2026, `88d1341`: a fresh testnet name and a request label check on the emulator.

  <details><summary>The run step by step</summary>

  On 19 Dec 2026 an APK built from `88d1341` (prod release, arm64, SHA-256 `ab4e1f45a4eea7b8a24fe5267f1bba898ad54c03e706ba8953b2ae7df22f582b`, not published) ran on the Android emulator with testnet Wallet 2 and Private lookups (Nym) on. Nothing was sent. `zingopaytest.zec` was registered at testnet height 4763302. It resolved over Nym with "registered in the last day" on Send. Review showed the card "zingopaytest.zec was registered recently" and What was checked: Typed in To, Over Nym, less than a minute old ([Send](docs/img/testnet-zt-send-fresh.png), [Review](docs/img/testnet-zt-review-fresh.png), [What was checked](docs/img/testnet-zt-review-checked.png)). A `zcash:` link to the wallet's own address with `label=zingopaytest.zcash` showed "This QR calls itself zingopaytest.zcash, but that name points to another address." with a tick box, and the Review button was disabled until the tick. Review then showed Came from "Payment request (QR code or link)" and Looked up "Over Nym" ([Send](docs/img/testnet-zt-qrlabel-send.png), [Review](docs/img/testnet-zt-qrlabel-review.png)).

  </details>
- On 20 Dec 2026 three ZNS names were registered on testnet from the app on the Android emulator: testnet Wallet 2 (`utest10d82…63c578`), Receive, Get a name, then Send through NYM. After the first one the sheet said "pavlodarzec2012.zec is yours. It is saved in Contacts." The wallet payment ids are known only by their first and last characters. The claim txids and heights come from `events` of the testnet indexer `https://light.zcash.me/zns-testnet`. The emulator ran the prod release arm64 APK built from `67816f7` (SHA-256 `4ee8380e…f687`), which does not yet hold the fix `db246dd`; the three names were new names, so that bug did not affect them.

  | Name | Wallet payment | Claim txid (indexer) | Height |
  | --- | --- | --- | --- |
  | `pavlodarzec2012.zec` | `e97a9f…b9ca18`, 12:09, 0.02774678 TAZ | `bdf64e68cd4fb43a1cef9c72fc462bcec21fca75b0e25bf457b00f4027a38372` | 4,765,517 |
  | `tengecashier2012.zec` | `b1ce78…fdab7d`, 12:13, 0.02772435 TAZ | `e857f5f28eed68a2791403e5cbf766bedc872185b2afc8ec09a0521f498d9c12` | 4,765,523 |
  | `almatyshop2012.zec` | `e16914…50cf52`, 12:25, 0.02773807 TAZ | `acedc6dc043c77bb6b21beaaace3445df3cd4a1a30e3537c82bdfd4d02056d22` | 4,765,549 |

  An earlier try, `zingokazakh2012.zec`, failed over Nym with a transport timeout, and no funds left the wallet. The bug it exposed and its fix: [Found and fixed on 20 Dec 2026](#found-and-fixed-on-20-dec-2026). Renewal and moving a name to another address were not run.

  Resources used: Zcash Names (`zcashme/zns-resolver`: the memo formats of SDK 0.19.0; lookups use `zcashname-sdk` 0.12.0), Names Testnet (the indexer at `https://light.zcash.me/zns-testnet`, whose `events` list the three claims above) and ZNS Mint (`zcashme/zns-mint`, whose treasury all three payments went to). Details: [docs/NAME_REGISTRATION.md](docs/NAME_REGISTRATION.md).
- Mainnet receive: on 20 Dec 2026 the APK built from `67816f7` on the emulator (Wallet 1, mainnet) received 0.0003 ZEC sent from another wallet by scanning a ZIP-321 QR of its address, transaction `1d79a2…1c3d0d` (prefix and suffix as the app shows them), confirmed. No ZEC was spent from Zingo on mainnet, and no name was registered there.
- History → Filters → ZNS names finds sent payments by the name their row shows and sends no request while the user types. With Show names in history off it says names are off: `__tests__/History.nameSearch.unit.tsx`. A Jest test, not run on a device.
- Every statement in [docs/THREAT_MODEL.md](docs/THREAT_MODEL.md) names the test behind it. Every line the Review screen can show, with its text and test: [docs/CONFIRM_SCREEN.md](docs/CONFIRM_SCREEN.md). The three rows that happen outside the JavaScript runtime say how they were checked instead.

Not proven, the most important first:

- No usable capture of a device's traffic. One emulator capture with `-tcpdump` on 19 Dec 2026 held only Android system traffic. It held none of the wallet's own, not even its sync with `zec.global`. The wallet's packets took a path the capture did not record, and the PASS of `nym-pcap-report.py` on it shows nothing about the app. The rule that a private lookup never falls back to clearnet is shown by Jest tests with a mocked network (`scripts/verify-no-clearnet.sh`).
- Nothing ran on a physical phone, and iOS was not built.
- Match names locally ran on one emulator, with two downloads, over Nym, from an unpublished APK. It is not in the `rc3` APK. The download time was not measured apart from navigation. The direct route, History names and a failed download were not tried on a device. With the setting off, the default, every forward lookup sends the name to the ZNS indexer, over Nym or over clearnet.
- The pin warning, the Zcash.me note and the other name warnings on the review were not reached on a device. Only the fresh-name card and the request label check were, on testnet, with nothing sent (the `88d1341` run under Proven). The testnet payments went to links without a ZNS name. The mainnet `aaron.zec` lookup stopped before Review because the wallet holds 0.0 ZEC.
- The Nym lookup time (about 40 s for the first lookup) was measured once, on one emulator run.

Also not proven:

- The clipboard swap check, contact look-alikes, the sent name line and the other features not listed above are shown by Jest tests and Storybook only.
- The Ashyq Qor fund's own donation request is a testnet one. A mainnet Zingo refuses it as "Was not a valid Zcash address" and fills nothing (`__tests__/Send.scanEntry.unit.tsx`). The fund has no ZNS name. A testnet Zingo opened it on the emulator.

<a id="what-ran-where"></a>

### Name features: on a device or in tests

"Emulator" means an Android emulator run of a release APK, with the screen file named. "Tests" means Jest tests and Storybook only.

| Feature | Where it was seen |
| --- | --- |
| A typed name resolved over clearnet | Emulator, mainnet: [android-name-clearnet.png](docs/nym/shots/android-name-clearnet.png) |
| A typed name resolved over Nym | Emulator, mainnet: [rc3-mainnet-aaron-lookup.png](docs/img/rc3-mainnet-aaron-lookup.png), [android-name-via-nym.png](docs/nym/shots/android-name-via-nym.png) |
| Match names locally and Requests this session | Emulator, mainnet, over Nym, unpublished APK: [live-local-registry-settings.png](docs/img/live-local-registry-settings.png), [live-local-registry-cleared.png](docs/img/live-local-registry-cleared.png) |
| Name registered in the last day, What was checked | Emulator, testnet: [testnet-zt-send-fresh.png](docs/img/testnet-zt-send-fresh.png), [testnet-zt-review-fresh.png](docs/img/testnet-zt-review-fresh.png), [testnet-zt-review-checked.png](docs/img/testnet-zt-review-checked.png) |
| Request label that names another address | Emulator, testnet: [testnet-zt-qrlabel-send.png](docs/img/testnet-zt-qrlabel-send.png), [testnet-zt-qrlabel-review.png](docs/img/testnet-zt-qrlabel-review.png), [testnet-zt-qrlabel-sapling.png](docs/img/testnet-zt-qrlabel-sapling.png) |
| Zcash.me profile check, pin and re-registration warnings, look-alike checks, public-name note, age of a cached answer, name service down, Check again over Nym, paid before, Sent to a name, Names in History, Check my name, Request with my name, Share my name, names in memos | Tests |

## Found and fixed on 20 Dec 2026

The first testnet purchase, `zingokazakh2012.zec`, failed over Nym with a transport timeout. History kept the send as Failed, and Get a name then refused to buy the name again with "waiting for a block". Commit `db246dd` makes the sheet skip failed sends when it looks for paid requests (`app/uris/znsRegister.ts`). The test in `a3f8b43` (`__tests__/znsRegister.unit.test.ts`) checks that a failed send to the treasury counts as no paid registration.

A review of the ZNS code found a second bug the same day. The wallet compared the ZNS treasury address character by character. Bech32m also allows the address in capitals, as a QR code may carry it. A treasury payment written in capitals then looked like an ordinary payment and skipped the memo, reply-address and network checks of a name request. `709ca21` compares the address in lower case, with a test that failed before the fix. The rc4 APK was built before this fix; rc5 contains it.

A third bug turned up in the payment check. When a typed name resolved to an address that the address book held under another name, the check before paying looked up the other name. `95082f6` checks the typed name itself, with a test that failed before the fix. The rc5 APK was built before this fix.

## How to verify our claims

Five commands. The first needs the APK from [Try it in 2 minutes](#try-it-in-2-minutes); the others run in a clone of this repository after `yarn install`, and the script makes its own fresh clone.

```
shasum -a 256 zingo-rc5-4f7bd43-arm64.apk   # ee1ca84b0fed81ffd03a007e2863c5a1ed0843bf2e07e3eb04bf3c7a3f61d562
bash scripts/verify-from-clone.sh           # fresh clone: tsc, eslint and the whole Jest suite, logs kept
npx jest __tests__/Send.nameInput.unit.tsx __tests__/SendConfirm.zcashMe.flow.unit.tsx   # look-alike names; what Zcash.me receives
npx jest __tests__/Send.scanEntry.unit.tsx __tests__/Send.znsCheck.unit.tsx __tests__/Confirm.znsPin.unit.tsx   # scan, paste, link; moved-name warning
FUZZ_SEED=12345 npx jest __tests__/nameParsers.fuzz.unit.test.ts __tests__/Send.adversarial.unit.tsx __tests__/adversarial.round2.unit.test.ts   # random and hostile input
```

`verify-from-clone.sh` takes an optional repository URL and branch, and needs git, Node (see `.nvmrc`) and Yarn 1. It builds no app and starts no emulator. `FUZZ_SEED` adds a run with that seed to the fixed ones; any whole number works.

`bash scripts/verify-no-clearnet.sh` is described in [Check it in 5 minutes](#check-it-in-5-minutes-no-phone-needed). It uses a mocked network and captures no device traffic.

Each factual statement of the entry documents, with the test, run log or screenshot that shows it, or "stated only": [docs/CLAIMS_AUDIT.md](docs/CLAIMS_AUDIT.md).

The latest full Jest run on this branch: 479 suites and 4283 tests pass at `dad8e74` (20 Dec 2026), with `tsc` at 0 errors and `eslint` at 0 errors and 14 warnings. At `d2a0884` the counts were 478 and 4258. At `866c9d9` the counts were 477 and 4244. At `9452c23` the counts were 475 and 4225. At `bd7313a` the counts were 475 and 4222, in a fresh Windows clone; that run holds the tests `a3f8b43`, `709ca21` and `95082f6`. At `67816f7` the counts were 473 and 4193, with `tsc` at 0 errors and `eslint` at 0 errors and 14 warnings. The logs of these local runs are not kept here; `scripts/verify-from-clone.sh` reruns them. At `6f13e33`, 139 of the 475 test files were added after upstream `93dc58a`, with 1078 of the 3226 `it`/`test` call sites, and 76 more call sites were added to upstream files (a static count from git by `scripts/count-own-tests.sh` at `6f13e33`, `.each` tables counted once).

## This fork and Zeno

[Zeno (ToxGL/zingo-pc)](https://github.com/ToxGL/zingo-pc) is another fork for the same challenge. On 19 Dec 2026 we read its README and four source files through the GitHub API (`src/utils/zns.ts`, `src/components/send/recheckZnsContacts.ts`, `src/components/sideBar/components/PayURIModal.tsx`, `public/paymentUri.js`). We did not run it.

| | This fork | Zeno |
| --- | --- | --- |
| Platform | Zingo mobile (React Native); ran on an Android 14 emulator | Zingo PC, a desktop Electron app (its README) |
| Name lookup on Send | Yes | Yes (`src/utils/zns.ts`) |
| Zcash.me profile with a mismatch warning | Yes, a warning on the review that holds Send until the tick | Yes, Confirm locked behind an alert and a check box (its README) |
| Lookups over Nym | Yes, off by default. The POST goes through `MixnetHttp.kt` in the app's native layer, and zingolib with its `mixnetFetch` is the upstream pin with no change | Yes, HTTPS POST over Nym in its own zingolib fork (its README) |
| Names in History | Yes, off by default | Yes (its README) |
| Re-check of saved contacts' names | Yes | Yes (`recheckZnsContacts.ts`) |
| Name registration, petitions | Registration, renewal and address change from Receive. Three names registered on testnet from the emulator, renewal and address change in Jest tests only ([docs/NAME_REGISTRATION.md](docs/NAME_REGISTRATION.md)). No petitions | Yes (its README) |
| Names outside a to z and 0 to 9 | A row "Letters from another alphabet", no lookup | The name pattern refuses them (`zns.ts`); what the screen says: not verified |
| The label of a payment request checked against ZNS | Yes | Not found in the files read; not verified for the whole repository |

One thing this fork has that we did not find in Zeno: a scanned, pasted or linked payment request whose label names a ZNS name is checked against ZNS, and Review waits for a tick unless ZNS points that name at the address of the request.

A third fork, Names in Zingo (azaslight/zingo-pc), downloads the whole ZNS registry by its own description. The three side by side, their columns from their own statements: [docs/COMPARISON.md](docs/COMPARISON.md).

## Challenge

- Submitted to the **Zingo × Zcash Name Service Challenge**, category **II Identity**. It is one of five separate projects by the same author ([docs/PIPELINE.md](docs/PIPELINE.md)), each submitted on its own.
- Each idea, resource and criterion on the event pages for this challenge and category, with its status and proof: [docs/EVENT_PAGE_CHECK.md](docs/EVENT_PAGE_CHECK.md).

### Challenge items: status

The ideas of the Zingo × Zcash Name Service Challenge, with the same status as [docs/EVENT_PAGE_CHECK.md](docs/EVENT_PAGE_CHECK.md). Partly says which part exists.

| Item | Status | Reason |
| --- | --- | --- |
| ZNS name lookup on Send | Done | Names resolve on Send, on an Android emulator over clearnet and over Nym |
| Nym only setting (no direct lookups) | Partly: tested in Jest, not on a device | Settings, Nym only. While it is on, forward and reverse ZNS lookups and the registry download refuse the direct route before any request leaves; with Private lookups off or the mixnet down the lookup fails, Send shows why and has no review button, and nothing falls back to the open internet (`app/uris/lookupRoute.ts`, `__tests__/nymOnly.unit.test.ts`, `__tests__/Send.nameInput.unit.tsx`). Zcash.me profile checks are outside this setting |
| Nym POST support in ZingoLib | Partly | The POST over Nym lives in the app's native layer. zingolib is the upstream pin with no change |
| Reverse lookup in History over Nym | Partly | Built with a forward check and covered by Jest tests. It was never run on a device |
| Profile verification on Zcash.me | Partly | The review compares the profile with the ZNS address. The warnings were never reached on a device |
| In-app name registration (4) | Done on testnet (registration); renewal and address change in Jest only | Receive, Get a name builds the request in the ZNS SDK 0.19.0 format (the wallet keeps `zcashname-sdk` 0.12.0 for lookups) and opens it on Send, which refuses an edited memo. The sheet checks the registry key, blocks a second payment and follows the name until the registry records it. Covered by Jest tests on mainnet and testnet. Three names were registered on testnet from the emulator on 20 Dec 2026, claim txids `bdf64e68…a38372`, `e857f5f2…498d9c12` and `acedc6dc…02056d22` ([What is proven](#what-is-proven-what-is-not)). Renewal and an address change were not run ([docs/NAME_REGISTRATION.md](docs/NAME_REGISTRATION.md)) |
| Crash-safe name purchase | Partly: tested in Jest, not on a device | Pressing Send in Get a name first saves the request (name, address, amount, memo and its SHA-256) for the wallet, then opens Send. When Get a name opens again, a saved request is checked against History: a sent claim marks it paid, otherwise it shows as not sent with Resume and Cancel, and it blocks a second payment for the name (`app/uris/znsRegister.ts`, `app/services/ZnsPendingClaimImpl.ts`, `__tests__/znsPendingClaim.unit.tsx`). The check runs when Get a name opens, not at app start |
| Signed payment request (who is asking) | Partly: tested in Jest, not on a device | Receive, Request with my name, Sign with my wallet key: the request gets an Ed25519 signature in its URI fragment (`#zns-sig=v1.<name>.<key>.<sig>`) over every byte before it, with a key hashed from the wallet's seed. A fragment is not part of the ZIP 321 query, so a wallet that does not know it pays the request as before; a `req-` parameter would make such wallets refuse it. When Send opens a scanned or pasted request it shows Request signed by <name> ✓ only when the signature verifies and the name's ZNS record pays the same address; a changed address, amount or memo, a signature for another name, or a name whose record pays elsewhere shows Signature does not match <name> and Review stays off; a request with no signature shows as unsigned (`app/uris/signedRequest.ts`, `__tests__/signedRequest.unit.test.ts`). Limit: a ZNS record has no field for a user key, so the key travels in the request and is not tied to the name by ZNS; the address check against the record is what ties the request to the name. A request opened from a zcash: link outside Send is not checked yet |
| Look-alike names blocked on the device, no network call | Partly: tested in Jest, not on a device | Send, To, and the label and signed name of a scanned or pasted request: a name with a Cyrillic or Greek letter drawn like a Latin one (`zеchariah.zec` with a Cyrillic `е`), a full-width Latin letter, a zero-width, byte-order or direction character between its letters (U+200B–U+200D, U+FEFF, U+202A–U+202E, U+2066–U+2069) or letters of two alphabets is blocked before any lookup. The row names the character and the Latin letter it imitates, Review stays off, and a signed request whose signed name holds such a character is held as a mismatch. Code: `app/uris/lookalikeReason.ts`, with the skeleton map in `app/uris/confusable.ts`; tests in `__tests__/lookalikeReason.unit.test.ts` and `__tests__/Send.nameInput.unit.tsx`, including that `fetch` is not called |
| Name-holder petitions (5) | Not done | Not built |
| Message signing and verified memos (6) | Partly | The wallet verifies the registry operator's Ed25519 signature on a name record and on a registration memo, and the Merkle proof of a record, in Jest tests with vectors from zcashname-sdk. Every name lookup runs the record check and refuses a signed record that does not verify; the live indexers send no signature yet, so live records pass unsigned. The wallet signs no message: Binding Layer 9.0.0 has no sign function ([docs/MESSAGE_SIGNING.md](docs/MESSAGE_SIGNING.md)) |

### Category II ideas: status

| Item | Status | Reason |
| --- | --- | --- |
| Recipient verification | Partly | The core of this fork: before Review, a ZNS name is checked against the Zcash.me profile with the same name, a name that moved to another address since your last payment is flagged, and look-alike names stop before any lookup. Jest tests (`SendConfirm.zcashMe.flow.unit.tsx`) and Storybook; on the emulator only the card of a fresh name was shown ([docs/EVENT_PAGE_CHECK.md](docs/EVENT_PAGE_CHECK.md)) |
| Private contact directories | Partly | Match names locally: the ZNS registry downloads to memory and names match on the phone, with no lookup per name (`localRegistry.lookups.unit.test.ts`). Settings shows the count and SHA-256 and has Refresh now; a failed refresh leaves no registry, so lookups fail closed (Jest only). Ran on the emulator; the direct (non-Nym) route of the registry was not run on a device |
| Payment-based authentication, wallet authentication | Partly | A ZNS name holder logs in by paying back a challenge memo sent to the name's address. The wallet side and a reference verifier with single-use nonces, expiry and replay checks exist as logic and Jest tests. No screen calls them and no live service uses them ([docs/IDENTITY.md](docs/IDENTITY.md)) |
| Spam prevention | Partly | A memo filter lets in a memo that paid a minimum or whose reply-to address matches a saved name. Logic and Jest tests. History does not use it yet ([docs/IDENTITY.md](docs/IDENTITY.md#memo-inbox-filter)) |
| Membership credentials, pseudonymous reputation | Partly | Name age from the indexer's registration height, paid-before counts and Zcash.me verification, each tagged with its source, and a group rule on registration height. Logic and Jest tests. The review does not show it yet ([docs/IDENTITY.md](docs/IDENTITY.md#name-standing-and-membership)) |
| Messaging interoperability | Not done | The fork reads payment memos only |

## Existing work and AI assistance

- **Upstream (not ours):** Zingo Mobile (Zingo Labs): the whole wallet, ZNS resolution in Send included; see License and credits.
- **Ours:** every commit on this branch after upstream `dev` at `93dc58a`. The first 153 of them, up to `f6a41ee`, were made before the start on 19 Dec 2026 at 11:00 UTC+5, as were the 14 commits of the `zns-private-lookup` branch. Together they hold the Zcash.me check, the review notes, the pins, the look-alike rule, Check my name, their tests and the video. Everything after that commit was made during the event. Commit by commit: [docs/TIMELINE.md](docs/TIMELINE.md).
- **Reused:** the path-of-money picture from the Ashyq Qor repository (MIT), and the zcashname-sdk and Zcash.me services listed under License and credits.
- **AI:** The code, the tests and the documentation, this README included, were written with Claude Code (Anthropic) under the direction of the project's single author.

## License and credits

- Zingo Mobile is by Zingo Labs, under the MIT License ([`LICENSE`](LICENSE), "Copyright (c) 2026 The Zingoista Movement"). Upstream: https://github.com/zingolabs/zingo-mobile.
- The changes in this fork are released under the same MIT License.
- Only our changes: [compare `93dc58a`…`zcashme-profile-check`](https://github.com/waynescript1-ctrl/zingo-zns-profile/compare/93dc58abb778860cd6a7ed445042fa42e44ad86f...zcashme-profile-check).
- ZNS: [zcashname-sdk](https://www.npmjs.com/package/zcashname-sdk). Profiles: [Zcash.me](https://zcash.me).
- This repository is an independent fork made for the Zcash Build Weekend and is not endorsed by Zingo Labs.
- The README of the original app: [docs/UPSTREAM_README.md](docs/UPSTREAM_README.md).

## Also in this fork

Not part of the ZNS entry, listed for completeness. Details in [ZCASHME_PROFILE_CHECK.md](ZCASHME_PROFILE_CHECK.md#aq1-fund-memos) and [FORK_README.md](FORK_README.md):

- AQ1 fund memos: History tags donations, votes, spends and anchors of the Ashyq Qor fund format, with a donor code search and campaign totals. A shop invoice from the Unstoppable cashier reads as an invoice.
- Zingo in Kazakh: Settings → Language → Қазақша.
