# Android emulator run, 19 December 2026

The fork ran on an Android emulator for the first time on 19 December 2026 at about 11:50 UTC+2.

| Item | Value |
| --- | --- |
| Commit | `803cf92` (branch `zcashme-profile-check`) |
| Build | `assembleProdDebug`, arm64-v8a, JavaScript served by Metro |
| Emulator | Pixel 6 image, Android 14 (API 34), arm64 |
| Wallet | A new mainnet wallet with a zero balance, synced against zec.global |

## What ran

1. Send, recipient `alice.zec`, Nym off. The row read "No one has this name yet. Check the spelling."
2. Send, recipient `aaron.zec`, Nym off. The row showed the name with `u12zsp...a7s5td`, and picking it filled the recipient ([android-name-clearnet.png](shots/android-name-clearnet.png)).
3. Settings → Privacy & Security showed "Check names on Zcash.me", "Private lookups (Nym)" and "Show names in history" ([android-settings.png](shots/android-settings.png)). Private lookups was turned on and saved.
4. Send, recipient `abraham.zec`, a name not looked up before. The row showed `u13z3y...errrlc · via Nym` after about 40 s ([android-name-via-nym.png](shots/android-name-via-nym.png)).

During step 4 the device log (`adb logcat`, tag `MixnetProxy`) printed the zingolib Nym client statistics. The real-packet counters were non-zero (110 sent and 133 received at 11:57:25), next to the cover traffic.

## What did not run

The Review and Confirm screens need a balance, and the wallet had none. The Zcash.me note on the review, the pin tick box and the look-alike row were not reached on the emulator. A second lookup of `aaron.zec` after Nym was turned on came back at once from the in-memory cache, without the "via Nym" tag. A later commit, `a31e7c6` ("fix(uris): key the ZNS and Zcash.me caches by lookup route"), keyed both caches by route. A lookup over Nym now never takes an answer cached over clearnet (`__tests__/privateLookups.cacheRoute.unit.test.ts`). The fix was not run on the emulator.

## Build notes

The Android build failed in a folder whose path holds a space: the `-ffile-prefix-map` flags in `android/app/build.gradle.kts` split on it. The build ran from a copy of the tree in a path without spaces. Reanimated 4.1.7 looked for `libworklets.so` under `intermediates/cmake/debug/obj`, and the file was copied there by hand from `intermediates/cxx/Debug/<hash>/obj`. The repository was not changed for either step.
