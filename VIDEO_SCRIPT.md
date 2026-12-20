# Video script: pay by name, check the name (2:55)

A storyboard in the style of the owner's sample: a dark background, gold chapter numbers, text on the left, a phone frame on the right with real footage. Every phone shot is a real emulator recording, an emulator screenshot or a Storybook render, and its caption says which and on what network. A shot marked TO RECORD has no footage yet. Until it is recorded, it is a text card with no phone.

The voice is English, at most 2.3 words a second and at most 1,400 characters in all. The last column gives words and seconds per shot. Voice: ElevenLabs via vidIQ.

## Shots

| Time | Part | Title | Picture | Caption | Voice | Words / s |
| --- | --- | --- | --- | --- | --- | --- |
| 0:00–0:08 | Problem | 01 · One wrong name | Motion title on black, gold `01`. Phone frame right: `zns-name-lookup.mp4` 6.0–12.0 s (typing `aaron.zec`) | Android emulator, mainnet, build not recorded | Zingo pays names like aaron dot zec. | 7 / 8 s |
| 0:08–0:15 | Problem | Money gone, no undo | Motion: the name splits into two addresses, one marked wrong. No phone |  | One wrong name, and the money is gone for good. | 10 / 7 s |
| 0:15–0:30 | Solution | 02 · Check before you pay | Motion: the chapter titles of 0:30–1:46 appear one by one in gold, left |  | Zingo checks the name before you pay: a mismatch holds Send until you tick a box — shown in tests, and on the emulator for two cases. | 26 / 15 s |
| 0:30–0:42 | How it works | Names over Nym | `zns-name-lookup.mp4` 14.0–21.0 s at 1x (looking up, then the row with the address and "via Nym"), hold the last frame | Android emulator, mainnet, build not recorded | Turn private lookups on — they are off by default — and the server sees a Nym exit, not your IP. | 19 / 12 s |
| 0:42–0:54 | How it works | A name registered yesterday | `docs/img/testnet-zt-send-fresh.png`, then `docs/img/testnet-zt-review-fresh.png` with the card "zingopaytest.zec was registered recently" | Android emulator, testnet, stills | A name under a day old gets a caution on the review. | 12 / 12 s |
| 0:54–1:06 | How it works | Look-alike names | `docs/zcashme-check/name-lookalike.png` | Storybook render | A name with a letter from another alphabet is flagged and not looked up. | 14 / 12 s |
| 1:06–1:20 | How it works | The QR label is not trusted | `zns-qr-label.mp4` 2.0–14.0 s (3.5 s "Checking aaron.zec from this QR", 7.5 s the red row and the tick box). Then the testnet stills `docs/img/testnet-zt-qrlabel-send.png` (Review disabled until the tick) and `docs/img/testnet-zt-qrlabel-review.png` (Came from "Payment request") | Android emulator, mainnet. The stills: testnet | A payment link can claim a name. Zingo checks it, and Send waits for a tick. | 16 / 14 s |
| 1:20–1:29 | How it works | Zcash.me and ZNS disagree | `docs/zcashme-check/other-address.png`, a render from before the tick box | Storybook render, sample data; Jest test, not run on a device | If Zcash.me holds another address, the review names both and waits for a tick — in tests. | 16 / 9 s |
| 1:29–1:36 | How it works | Find a payment by name | Text card: History → Filters → ZNS names, `ali`, the matched part in bold. No phone: not run on a device | Jest test | History finds payments by name, asking no server — so far in tests. | 12 / 7 s |
| 1:36–1:46 | How it works | Match names locally | Stills `docs/img/live-local-registry-send.png`, then `docs/img/live-local-registry-settings.png` ("439 names in memory, downloaded over Nym", "ZNS indexer: 10, over Nym: 10", "zcash.me: 0") | Android emulator, mainnet, one run, unpublished APK `5882a85` | Or, off by default, Zingo fetches all 439 names over Nym and matches on the phone. | 16 / 10 s |
| 1:46–1:57 | Proof | 03 · A real payment | Stills `docs/img/testnet-b3-zingo-review.png` → `docs/img/testnet-b5a-zingo-nym-timeout.png` → `docs/img/testnet-b5-zingo-sent.png`, then `B6-zingo-tx.png` cropped to the Transaction ID row (`7001c6…59cde7`) | Android emulator, testnet, build `4a9245e`; tx `7001c619…b959cde7` | A testnet payment over Nym: the first try failed, nothing lost; the second confirmed in three blocks. | 17 / 11 s |
| 1:57–2:05 | Proof | Three names bought from the app on testnet | Stills `docs/img/readme/get-a-name-is-yours.png`, then `docs/img/readme/sent-3-blocks.png`. Text left: `pavlodarzec2012.zec`, `tengecashier2012.zec`, `almatyshop2012.zec` | Android emulator, testnet, 20 Dec 2026 | Three names were bought from the app on testnet. Renewing or moving one ran only in tests. | 17 / 8 s |
| 2:05–2:11 | Proof | 4198 tests pass | Text left: "474 suites, 4198 tests pass at c9957d6" and the own/upstream line from `scripts/count-own-tests.sh`. Right: README "What is proven" in a browser |  | Each README security claim names its test or emulator shot. | 10 / 6 s |
| 2:11–2:16 | Proof | Check it in 5 minutes | README "Check it in 5 minutes (no phone needed)" in a browser, the three commands |  | Three commands check it in five minutes, no phone. | 9 / 5 s |
| 2:16–2:35 | Privacy | 04 · Who learns what | Motion: the README table with three columns lit one by one: private lookups off, on, Match names locally |  | By default the server sees the name and your IP. With Nym, the name but not your IP. Matching locally, only a download — but the Zcash.me check still sends the username. | 31 / 19 s |
| 2:35–2:55 | Ending | Not proven yet | Text card: "Not proven: a physical phone, iOS, a traffic capture of the Nym route, most review warnings outside tests, renewing or moving a name. The record signature check is not wired in." Last line: "Voice: ElevenLabs via vidIQ. Code: with Claude." |  | Not proven: a physical phone, iOS, a Nym traffic capture, most warnings outside tests, renewing or moving names; signature checks aren't wired in. Voice: ElevenLabs. Code: Claude. | 27 / 20 s |

## Source files

| File | Length | What it shows | Where it came from |
| --- | --- | --- | --- |
| `zns-name-lookup.mp4` | 75.1 s, 1080×2400 | Wallet 1, mainnet, Nym on. 7–13 s typing `aaron.zec`, 12–13 s a red "This isn't a Zcash address" while the name is partial, 14–17 s "Looking it up…", from about 18 s the row "aaron.zec · Not in your contacts · u12zsp...a7s5td · via Nym". After 22 s unrelated typing | Emulator recording, 19 Dec 2026 15:08. The build is not recorded with the clip. The earlier script listed APK `768063e` |
| `zns-qr-label.mp4` | 59.3 s, 1080×2400 | Wallet 1, mainnet. 3.5 s "Checking aaron.zec from this QR…", 7.5 s the red row "This QR calls itself aaron.zec, but that name points to another address" with Why? and the tick box. No change after 7.5 s | Emulator recording, 19 Dec 2026 15:22, build as above |
| `A1-zingo-fund-review.png` | still | Testnet Wallet 2, the fund's review with "Check by voice: truck · cotton · meteor · pillow", NYM Enhanced | Screenshot, release `4a9245e` |
| `B6-zingo-tx.png` | still | Testnet, "Sent −0.00097291 TAZ · Confirmed", 3 confirmations, Transaction ID `7001c6…59cde7`. It also shows "Your donation dukeni-almaty", the wording of `4a9245e` that `3718f94` fixed. Crop to the ID row | Screenshot, release `4a9245e` |
| `docs/img/testnet-b3-zingo-review.png`, `testnet-b5a-zingo-nym-timeout.png`, `testnet-b5-zingo-sent.png` | stills | The invoice payment: review over Nym, the failed first try, the confirmed second | In the repository |
| `docs/img/testnet-z-invoice-fixed.png`, `docs/img/rc3-history-invoice-tag.png` | stills | `rc3`: invoice #8 on Send, the History label | In the repository |
| `docs/img/live-local-registry-send.png`, `docs/img/live-local-registry-settings.png` | stills, 405×900 | Unpublished APK of `5882a85`, mainnet, Match names locally and Nym on: the Send row, the 439 line with the counters after the second download. `live-local-registry-cleared.png` shows the registry cleared after the lock screen | In the repository |
| `docs/img/rc3-mainnet-aaron-lookup.png` | still | `rc3`, mainnet: `aaron.zec` via Nym, Review disabled at 0.0 ZEC | In the repository. A fallback for 0:30 |

The two clips and `A1`, `B6` are kept outside the repository with the video project.

## To record

- 1:20: the Zcash.me other-address note with its tick box. `other-address.png` predates the tick box.
- 1:29: History → Filters → ZNS names with a query. Its only proof is a Jest test, so it stays a text card until it runs on a device.
- Look-alike names (0:54) and Match names locally (1:36) have stills only, no clip.

If a shot is not recorded, its voice line and a text card take its place, and the 2:35 card adds that warning to "Not proven". The 0:42 and 1:06 Review shots were taken as testnet stills on 19 Dec 2026.
- `B7-cashier-paid8.png` shows the Unstoppable cashier, a separate project. It is left out.

## Numbers on screen

- `7001c619…b959cde7`: [docs/RUN-TESTNET-2026-12-19.md](docs/RUN-TESTNET-2026-12-19.md).
- 474 suites and 4198 tests at `c9957d6`, with `tsc` and `eslint` at 0 errors: a local full check on 20 Dec 2026. Its log is not kept here, and `scripts/verify-from-clone.sh` reruns it.
- The own/upstream split: run `bash scripts/count-own-tests.sh` at `d17d59c` and copy its lines. At `d17d59c` it printed 128 of 464 test files added after upstream, and 969 call sites in them plus 67 net in upstream files, of 3108.
