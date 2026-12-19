# Video script: pay by name, check the name (2:55)

A storyboard in the style of the owner's sample: a dark background, gold chapter numbers, text on the left, a phone frame on the right with real footage. Every phone shot is a real emulator recording, an emulator screenshot or a Storybook render, and its caption says which and on what network. A shot marked TO RECORD has no footage yet. Until it is recorded, it is a text card with no phone.

The voice is English, at most 2.3 words a second and at most 1,400 characters in all. The last column gives words and seconds per shot. Voice: ElevenLabs via vidIQ.

## Shots

| Time | Part | Title | Picture | Caption | Voice | Words / s |
| --- | --- | --- | --- | --- | --- | --- |
| 0:00–0:08 | Problem | 01 · One wrong name | Motion title on black, gold `01`. Phone frame right: `zns-name-lookup.mp4` 6.0–12.0 s (typing `aaron.zec`) | Android emulator, mainnet | Zingo pays names like aaron dot zec. | 7 / 8 s |
| 0:08–0:15 | Problem | Money gone, no undo | Motion: the name splits into two addresses, one marked wrong. No phone |  | One wrong name, and the money goes to someone else for good. | 12 / 7 s |
| 0:15–0:30 | Solution | 02 · Check before you pay | Motion: the chapter titles of 0:30–1:50 appear one by one in gold, left |  | This fork checks the name before you pay. A mismatch holds the send button until you tick a box. | 18 / 15 s |
| 0:30–0:42 | How it works | Names over Nym | `zns-name-lookup.mp4` 14.0–21.0 s at 1x (looking up, then the row with the address and "via Nym"), hold the last frame | Android emulator, mainnet | With private lookups on, the name travels the Nym mixnet. The name server sees a Nym exit. | 17 / 12 s |
| 0:42–0:54 | How it works | A name registered yesterday | TO RECORD: testnet Review for `zingopaytest`, with the card "zingopaytest was registered recently". Plan A in the testnet run notes | Android emulator, testnet (after recording) | A name registered less than a day ago gets a caution on the review. | 14 / 12 s |
| 0:54–1:06 | How it works | Look-alike names | `docs/zcashme-check/name-lookalike.png` | Storybook render | A name with a letter from another alphabet is flagged, and nothing is looked up. | 15 / 12 s |
| 1:06–1:20 | How it works | The QR label is not trusted | `zns-qr-label.mp4` 2.0–14.0 s (3.5 s "Checking aaron.zec from this QR", 7.5 s the red row and the tick box). TO RECORD: the testnet Review waiting for that tick, plan C | Android emulator, mainnet. The Review part: testnet (after recording) | A payment link can call itself a name. Zingo checks the label, and the review waits for a tick. | 19 / 14 s |
| 1:20–1:32 | How it works | Zcash.me and ZNS disagree | `docs/zcashme-check/other-address.png`, a render from before the tick box. TO RECORD: the story with the tick box, or an emulator recording | Storybook render | When Zcash.me holds another address, the review names both, and Send waits for a tick. | 15 / 12 s |
| 1:32–1:41 | How it works | Find a payment by name | TO RECORD: History → Filters → ZNS names, typing `ali`, the matched part in bold | Android emulator (after recording) | History finds payments by name, without asking any server. | 9 / 9 s |
| 1:41–1:50 | How it works | Match names locally | Stills `docs/img/live-local-registry-send.png`, then `docs/img/live-local-registry-settings.png` ("439 names in memory, downloaded over Nym", "ZNS indexer: 10, over Nym: 10", "zcash.me: 0") | Android emulator, mainnet | Or Zingo downloads all 439 names over Nym and matches them on the phone. | 14 / 9 s |
| 1:50–2:05 | Proof | 03 · A real payment | Stills `docs/img/testnet-b3-zingo-review.png` → `docs/img/testnet-b5a-zingo-nym-timeout.png` → `docs/img/testnet-b5-zingo-sent.png`, then `B6-zingo-tx.png` cropped to the Transaction ID row (`7001c6…59cde7`) | Android emulator, testnet | A testnet payment over Nym. The first try failed, and no coins left. The second confirmed in three blocks. | 19 / 15 s |
| 2:05–2:13 | Proof | 3768 tests pass | Text left: "443 suites, 3768 tests pass at fb518d8" and the own/upstream line from `scripts/count-own-tests.sh`. Right: README "What is proven" in a browser |  | Every security statement names the test behind it. | 8 / 8 s |
| 2:13–2:20 | Proof | Check it in 5 minutes | README "Check it in 5 minutes (no phone needed)" in a browser, the three commands |  | Three commands check it in five minutes, with no phone. | 10 / 7 s |
| 2:20–2:40 | Privacy | 04 · Who learns what | Motion: the README table with three columns lit one by one: private lookups off, on, Match names locally |  | Lookups off: the server sees the name and your IP. With Nym, it sees the name only. Matching locally, it sees a download. | 23 / 20 s |
| 2:40–2:55 | Ending | Not proven yet | Text card: "Not proven: a physical phone, iOS." Last line: "Voice: ElevenLabs via vidIQ. Code: with Claude." |  | Not proven yet: a physical phone and iOS. Voice by ElevenLabs. Code written with Claude. | 15 / 15 s |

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

- 0:42, plan A: testnet Review for `zingopaytest` with the fresh-name card. The name was registered at testnet height 4763302 and reads as fresh until about height 4764454.
- 1:06, plan C: a `zcash:` link with `label=zingopaytest.zcash` and another address, opened on the testnet wallet, then Review waiting for the tick.
- 1:20: the Zcash.me other-address note with its tick box. `other-address.png` predates the tick box.
- 1:32: History → Filters → ZNS names with a query.
- Look-alike names (0:54) and Match names locally (1:41) have stills only, no clip.

If a shot is not recorded, its voice line and a text card take its place, and the 2:40 card adds the review warnings to "Not proven".
- `B7-cashier-paid8.png` shows the Unstoppable cashier, a separate project. It is left out.

## Numbers on screen

- `7001c619…b959cde7`: [docs/RUN-TESTNET-2026-12-19.md](docs/RUN-TESTNET-2026-12-19.md).
- 443 suites and 3768 tests at `fb518d8`: a local `npx jest` run on 19 Dec 2026. Its log is not kept here, and `scripts/verify-from-clone.sh` reruns it.
- The own/upstream split: run `bash scripts/count-own-tests.sh` at `fb518d8` and copy its lines. At `fb518d8` it printed 107 of 443 test files added after upstream, and 810 call sites in them plus 54 net in upstream files, of 2936.
