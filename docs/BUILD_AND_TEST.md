# Build, run and test

Moved from the README.

## Installation

**Without building (about a minute):** the latest pre-release is [build-weekend-2026-rc5](https://github.com/waynescript1-ctrl/zingo-zns-profile/releases/tag/build-weekend-2026-rc5): `zingo-rc5-4f7bd43-arm64.apk`, a prod release arm64 build of `4f7bd43`, 90,412,251 bytes, SHA-256 `ee1ca84b0fed81ffd03a007e2863c5a1ed0843bf2e07e3eb04bf3c7a3f61d562`. The pre-release [build-weekend-2026-rc4](https://github.com/waynescript1-ctrl/zingo-zns-profile/releases/tag/build-weekend-2026-rc4) (`3e18bb8`, SHA-256 `58f42cb8df46a0b9fae3cb458e9c30b2b24daf995d1c4cdd4a01b20669444b43`) is the build checked on the emulator. The older pre-release [build-weekend-2026-rc3](https://github.com/waynescript1-ctrl/zingo-zns-profile/releases/tag/build-weekend-2026-rc3) has `zingo-zns-profile-arm64.apk` (arm64, Android 9+, JavaScript bundled, 90,327,115 bytes), built from `da5fc83` with `assembleProdRelease -PreactNativeArchitectures=arm64-v8a`, SHA-256 `596470e5babaef93c24d844715f3c4452e05e777188d4781819c14d7dd6c9fe0`. Check it with `shasum -a 256`, install with `adb install`, create a new wallet without funds, open Send and type a name such as `aaron.zec`. On the emulator with a testnet wallet it showed the cashier's invoice #8 link as "Invoice #8 · 300 ₸ · dukeni-almaty · invoice code E7G2V9F5". The earlier `rc2` APK from `768063e` ran on an Android 14 emulator on 19 Dec 2026: the name resolved via Nym, and a `zcash:` link opened from another app with `label=aaron.zec` and a different address showed the red QR label row with its own Why? text and tick.

Prerequisites, from [docs/android_developer_quickstart.md](android_developer_quickstart.md):

- Node at the version in [`.nvmrc`](../.nvmrc) (24.22.0, and `package.json` requires `>=22.13.0`). `nvm install` reads `.nvmrc`.
- Yarn 1 (`packageManager` is `yarn@1.22.22`).
- OpenJDK 18.
- Android SDK command-line tools, Platform API 36, Build-Tools 35.0.0, NDK 28.2.13676358, CMake.
- `ccache` on `PATH` (the Android C++ build fails without it).
- `ANDROID_HOME` and `JAVA_HOME` set as in the quickstart.
- Network access to `ghcr.io` for the first build: the Gradle build fetches the prebuilt zingolib Binding Layer pinned in `binding-layer.json`. No Rust toolchain is needed.
- For iOS: macOS with Xcode and CocoaPods, see [docs/ios_developer_quickstart.md](ios_developer_quickstart.md).

Tests and Storybook need only Node and Yarn.

Dependencies are the packages in `package.json` (React Native 0.81.6, `zcashname-sdk` 0.12.0) and the zingolib Binding Layer pinned in `binding-layer.json`.

Installation steps:

```sh
git clone -b zcashme-profile-check https://github.com/waynescript1-ctrl/zingo-zns-profile.git
cd zingo-zns-profile
nvm install                   # Node from .nvmrc
yarn                          # installs dependencies
```

The branch of this entry is `zcashme-profile-check`. The branch `zns-profile-verification`, the default on GitHub, mirrors it.

`yarn` runs `postinstall`, which applies `patch-package` and runs `node scripts/generate-swapkit-secrets.js`. That script writes the gitignored `app/swap/swapKitSecrets.ts`. Without a `SWAPKIT_API_KEY` environment variable it writes a placeholder, which is enough for TypeScript, Jest, Storybook and a build. Only swaps (an upstream feature, not part of this entry) need a real key. If the file is missing, run `node scripts/generate-swapkit-secrets.js` again.

Optional: `scripts/verify-from-clone.sh [repository URL] [branch]` does the same from a fresh clone in a new temporary directory (by default this fork, branch `zcashme-profile-check`): `yarn install --frozen-lockfile` with the placeholder swapKit file, then `tsc --noEmit`, `eslint .` and `jest --maxWorkers=1`, and prints the Jest totals and the path of the logs. It builds no app. The full Jest run takes several minutes.

## Running the Project

Configuration requirements: none for tests and Storybook. The app needs `android/local.properties` with `sdk.dir`, as in the quickstart. Private lookups (Nym) are off by default and turn on in Settings.

**Android app**

```sh
yarn start                    # Metro bundler, in its own terminal
yarn android:prod             # builds prodDebug and installs it on a running emulator or device
```

Or open `android/` in Android Studio, pick the `prodDebug` build variant and run `app`. An AVD with API 30 or higher matching the CPU (`arm64-v8a` on Apple Silicon, `x86_64` otherwise) is recommended in the quickstart.

**Network.** Zingo fixes the network (Mainnet, Testnet or Regtest) when a wallet is created. Testnet is supported: ZNS names resolve on testnet through `light.zcash.me/zns-testnet`, and the lookalike row, the pins with their address and registration warnings, and the fresh-name caution work there too. Each wallet keeps its own pins, and a wallet holds one network. The Zcash.me check, Check my name and the address book lines run on mainnet only, because Zcash.me profiles hold mainnet addresses (on testnet the comparison would always say "another address").

The build does not pick the network. `walletChainMismatch` in `app/LoadingApp/LoadingApp.tsx` reads the chain of the wallet file and compares it with the chain of a remote server. Offline mode opens any chain. On a mismatch the wallet is not opened, and the user sees "This wallet is on {net}", the line that the wallet and funds are fine, and "Switch to {net}", which moves to the automatic server of the wallet's chain (`__tests__/LoadingApp.walletChain.test.tsx`). `networkOf` in `app/uris/resolveZnsName.ts` then picks the ZNS indexer from the same chain, and `ZNS_INDEXER` in `app/uris/znsRpc.ts` holds the two URLs. A Regtest wallet gets no name lookup.

**Storybook (no wallet, no phone)**

```sh
yarn storybook:web            # http://localhost:6006
```

## Testing

**Automated**

```sh
npx jest                      # whole suite
npx tsc --noEmit              # TypeScript
npx eslint .                  # ESLint
```

| Check | Result on this branch |
| --- | --- |
| `npx jest` | 479 suites, 4283 tests, all pass (latest full run, at `dad8e74`, 20 Dec 2026). Earlier, 478 suites and 4258 tests at `d2a0884`; 477 suites and 4244 tests at `866c9d9`; 475 suites and 4225 tests at `9452c23`; 475 suites and 4222 tests at `bd7313a`; 474 suites and 4198 tests at `c9957d6`; 464 suites and 4075 tests at `d17d59c`. 139 of the 475 test files were added after upstream `93dc58a`, with 1078 of the 3226 `it`/`test` call sites, and 76 more call sites were added to upstream files (a static count from git by `scripts/count-own-tests.sh` at `6f13e33`, `.each` tables counted once). Later commits change the totals; the CI run of a commit (`ci.yaml` calls `jest-test.yaml`) has its own |
| `npx tsc --noEmit` | 0 errors at `c9957d6` (20 Dec 2026) |
| `npx eslint .` | 0 errors, 14 warnings, all in 4 upstream files this fork did not change (at `c9957d6`, 20 Dec 2026) |

A checkout that symlinks `node_modules` from another folder fails the snapshot suites that record a `testUri` path, only because of that path. Run the suite on a normal install. The video shows an earlier test count.

Only the tests for this entry:

```sh
npx jest zcashMe ZcashMe znsPin znsName znsRegistration paymentLeaks Confirm.leaks Send.typedName confusable nameSelfCheck CheckName contactZcashMe Send.nameInput Send.znsCheck
npx jest lookupTransport lookupRoute znsRpc privateLookups Settings.privateLookups   # Private lookups (Nym)
npx jest reverseZns History.znsName                                                  # Names in History
npx jest qrLabel checkedSummary Confirm.checkedSummary Confirm.checkReport addressWords AddressWords Confirm.addressWords nameRequest Receive.nameRequest memoNames checkedRecipient   # labels, summary, words, name request
```

The mixnet run from a Mac uses the same lookup code with Nym's `mixFetch` as the transport. Node 22 or later:

```sh
mkdir -p /tmp/nymproof && (cd /tmp/nymproof && npm init -y && npm i @nymproject/mix-fetch@3.1.2 tsx@4)
MIX_FETCH=/tmp/nymproof/node_modules/@nymproject/mix-fetch/dist/index.js \
  /tmp/nymproof/node_modules/.bin/tsx --tsconfig scripts/nym-proof/tsconfig.json \
  scripts/nym-proof/run.ts zooko aarnott
```

Expected results: Jest, TypeScript and ESLint pass with no errors. The mixnet run prints one table row per request. The recorded runs are in [docs/nym/RUN-2026-12-19.md](nym/RUN-2026-12-19.md).

What each test file covers is listed in [ZCASHME_PROFILE_CHECK.md → Tests](../ZCASHME_PROFILE_CHECK.md#tests).

**Storybook.** Run `yarn storybook:web` and open http://localhost:6006. In the sidebar:

| Story | What you should see |
| --- | --- |
| Send / Zcash.me note → Verified, Unverified, OtherAddress, Unchecked | The four review notes |
| Send / Zcash.me note → VerifiedViaNym, MixnetUnreachable | The "via Nym" tag over a verified note, and the mixnet failure caption |
| Send / Recipient field → NameViaNym, MixnetUnreachable | A found name with "via Nym" in its row, and the row that says the name service could not be reached through the mixnet |
| Send / ZNS pin note → Changed, Acknowledged | The pin warning with "Forget this name's saved address" and the tick box, clear and ticked |
| Send / ZNS pin note → Reregistered, ReregisteredMoved | "This name was registered again since your last payment", at the same address and at another one |
| Send / Payment leaks note → Transparent, Clearnet, All | The "What this payment shows" note with its lines |
| Send / Recipient field → LooksLikeKnownName | The "Looks like maria" row for `rnaria` |
| Send / Recipient field → Lookalike | The "Letters from another alphabet" row |
| AddressBook / Zcash.me line → Contacts | Four contacts: verified, another address at send time, unverified at send time, no check yet |
| Receive / Check my name → Empty | Type a name and press Check. One line per registry |
| Receive / Address words → OwnAddress, ContactRow | Four words and the note |
| Receive / Request with my name → OwnName | The QR of `zcash:…?label=alice.zcash` with Copy |
| Send / What was checked → TypedNameOverNym, RequestLabelMismatch | The What was checked table with Copy check report |

The Storybook toolbar has a Locale switch. `kk` renders the stories in Kazakh.

**Manual, in the app (mainnet wallet)**

1. **Profile on the review.** On Send, type a ZNS name whose username also has a Zcash.me profile. Pick the resolved name, enter an amount and open the review. Expected: one Zcash.me note under the details (verified, unverified or another address), with the profile's links as text. Zingo opens the review for a valid send only, and the wallet needs some spendable ZEC. Cancel on the review sends nothing.
2. **Settings switch.** Settings → Privacy & Security → Check names on Zcash.me off. Expected: no Zcash.me note on the review, only the ZNS line in Check my name, no Check now in the address book.
3. **Lookalike letters.** Paste `аlice.zec` where the first letter is Cyrillic `а` (U+0430). Expected: the "Letters from another alphabet" row under the field and no lookup. This also works on testnet.
4. **Pin change.** Pay a name once, then have the name's owner point it to another address in ZNS, and start a new payment to the same name. Expected: the warning "… pointed to a different address when you last paid it" with "Forget this name's saved address" and a tick box. The send button is disabled until the box is ticked. A tap on it hides the banner and shows a snackbar. This step needs a name whose address changes. The Storybook story and `__tests__/Confirm.znsPin.unit.tsx` show the same state without one.
5. **Private lookups (Nym).** Settings → Privacy & Security → Private lookups (Nym) on, save, then type a ZNS name on Send. Expected: the name row shows "via Nym", and the review's Zcash.me note carries the "via Nym" tag. With the network off, expected: a row that starts "Could not reach the name service" and says to paste the address instead. The name lookup over Nym ran once on an Android 14 emulator and showed "via Nym" after about 40 s for the first lookup ([docs/nym/RUN-ANDROID-2026-12-19.md](nym/RUN-ANDROID-2026-12-19.md)). The Zcash.me note over Nym on the review and the network-off case were not run on a device.
6. **Check my name.** Receive → Check my name under the address card, type a name. Expected: one line for ZNS and one for Zcash.me, accent with a check mark when the name points to this wallet, danger with a cross when it points elsewhere. No funds needed.

**Manual, in the app (testnet wallet, no payment)**

These three steps ran on 19 Dec 2026 on the Android emulator with testnet Wallet 2 and Private lookups (Nym) on, from an APK built from `88d1341` (prod release, arm64, SHA-256 `ab4e1f45a4eea7b8a24fe5267f1bba898ad54c03e706ba8953b2ae7df22f582b`, not published). Nothing was sent. A name counts as fresh for 1,152 blocks after its registration.

7. **A fresh name.** On Send, type a testnet name registered less than a day ago, such as `zingopaytest`, enter 0.0001 and open Review. Expected: "registered in the last day" on the Send row, and on Review the card "… was registered recently" and What was checked. Seen: [Send](img/testnet-zt-send-fresh.png), [Review](img/testnet-zt-review-fresh.png), [What was checked](img/testnet-zt-review-checked.png).
8. **A request label that names another address.** Open `zcash:<your testnet address>?amount=0.0001&label=zingopaytest.zcash` on the phone, for example with `adb shell am start -a android.intent.action.VIEW -d '<link>'`. Expected: "This QR calls itself zingopaytest.zcash, but that name points to another address." with a tick box, the Review button is disabled until the tick, and Review shows Came from "Payment request (QR code or link)". Seen: [Send](img/testnet-zt-qrlabel-send.png), [Review](img/testnet-zt-qrlabel-review.png).
9. **A request label on a Sapling address.** Open `zcash:<a testnet Sapling address>?amount=0.0001&label=zingopaytest.zcash`. Expected: "Can’t send to Sapling. Ask for an Ironwood address." under To, and the label line still shows: "This QR calls itself zingopaytest.zcash, but that name points to another address." with its tick box. Seen: [Send](img/testnet-zt-qrlabel-sapling.png).
