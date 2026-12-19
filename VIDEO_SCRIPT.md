# Video script: pay by name, check the name (2:58)

Every shot is real footage from the laptop: the Android emulator, the cashier of the Unstoppable fork, and the README in a browser. The voice-over is English, at most 2.5 words a second. Captions are at most 8 words.

## Clips

| Clip | What it shows | Build |
| --- | --- | --- |
| C1 | Send, `aaron.zec` typed with Private lookups (Nym) on, the row turns to the address with "via Nym" | APK `768063e`, mainnet |
| C2 | A `zcash:` link opened from another app, label `aaron.zec`, another address: the red row, its Why? text, the tick | APK `768063e`, mainnet |
| C3 | Receive with the four address words | release `4a9245e`, testnet Wallet 2 |
| C4 | The Ashyq Qor fund's link opened in Zingo, the review with "Check by voice: truck · cotton · meteor · pillow" and NYM Enhanced, then Cancel | release `4a9245e`, testnet Wallet 2 |
| C5 | The cashier's invoice #8 pasted, the review with "Check by voice: elbow · robot · garage · yacht", Send through NYM, the first try failing with "no TAZ left your wallet" | release `4a9245e`, testnet Wallet 2 |
| C6 | The retry: "Sent · Confirmed in 3 blocks" | same |
| C7 | The Unstoppable cashier: order #8 "Paid ✓ · Paid after expiry" | Unstoppable fork, laptop emulator |
| C8 | The README in a browser: What is proven, How to verify | GitHub |
| C9 | `docs/path-of-money.svg`, step 3 highlighted | README |

In C5 the `4a9245e` build names the invoice "Donation to dukeni-almaty". Commit `3718f94` fixed that wording after the run. Keep the caption of that shot on screen while the line shows, and do not voice the word donation over it. The `rc3` APK (`da5fc83`) shows "Invoice #8 · 300 ₸ · dukeni-almaty · invoice code E7G2V9F5" for the same link: re-shoot the Send part of C5 with it if time allows.

## Shots

| Time | Clip | Caption | Voice-over |
| --- | --- | --- | --- |
| 0:00–0:10 | C1, first frame, `aaron.zec` typed | One wrong name, money gone | Zingo pays names like aaron dot zec. One wrong name, and the money goes to someone else. |
| 0:10–0:30 | C1, the wait sped up with a timer | Name lookup over Nym, sped up | Zingo looks up aaron dot zec over the Nym mixnet. The name server sees only a Nym exit address. |
| 0:30–0:55 | C2 | Link label checked against ZNS | A payment link can call itself aaron dot zec. Here that name points to another address. Zingo shows a red row, explains why, and waits for a tick. |
| 0:55–1:08 | C3 | Check by voice: four words | Four words from the address. Read them over the phone to check it. |
| 1:08–1:30 | C4 | Fund link on testnet, cancelled | A real link from the Ashyq Qor fund opens on testnet. The review shows the words and the Nym route. We cancel here. |
| 1:30–1:55 | C5 | Failed closed: no TAZ left | Now a shop invoice. The first send times out on Nym. Zingo stops, and no coins leave the wallet. |
| 1:55–2:08 | C6 | Confirmed in 3 blocks | We try again. Sent, and confirmed in three blocks. |
| 2:08–2:18 | C7 | Other project: cashier shows Paid | The shop's cashier marks order eight as paid. |
| 2:18–2:35 | C8, tx `7001c619…b959cde7` on screen | 3660 tests pass at 6d37688, 95 of 431 test files ours | Each security statement names its test. Five commands in the README let you check them. |
| 2:35–2:45 | C9 | Step 3: the right recipient | This is step three of one donation's path: the name leads to the real recipient. |
| 2:45–2:53 | C8, Not proven | Not proven: phone, iOS | Not proven yet: a physical phone, iOS, and the name warnings on a real review. |
| 2:53–2:58 | Black, text only | Voice: ElevenLabs via vidIQ. Code: Claude | Voice by ElevenLabs. Code written with Claude. |

## Where each line comes from

| Shot | Source |
| --- | --- |
| C1, C2 | [docs/BUILD_AND_TEST.md](docs/BUILD_AND_TEST.md), Installation, and [docs/nym/RUN-ANDROID-2026-12-19.md](docs/nym/RUN-ANDROID-2026-12-19.md) |
| C3 to C7 | [docs/RUN-TESTNET-2026-12-19.md](docs/RUN-TESTNET-2026-12-19.md) |
| Test count | README, How to verify our claims |
| Not proven | README, What is proven, what is not |
| Nym exit | [docs/nym/README.md](docs/nym/README.md), Who sees what |
