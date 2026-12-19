# Video script: pay by name, check the name (2:55)

A storyboard in the style of the owner's sample: a dark background, gold chapter numbers, text on the left, a phone frame on the right with real footage. Every phone shot is a real emulator recording or screenshot. Its caption says the network it ran on. Shots without a recording remain text or motion until one exists.

The voice is English, at most 2.3 words a second, 1,100 characters in all. The last column gives words and seconds per shot.

## Shots

| Time | Title | Picture | Caption | Voice | Words / s |
| --- | --- | --- | --- | --- | --- |
| 0:00–0:08 | 01 · One wrong name | Motion title on black, gold `01`. Phone frame right: `zns-name-lookup.mp4` 6.0–12.0 s (typing `aaron.zec`) | Android emulator, mainnet | Zingo pays names like aaron dot zec. | 7 / 8 s |
| 0:08–0:15 | Money gone, no undo | Motion: the name splits into two addresses, one marked wrong. No phone |  | One wrong name, and the money goes to someone else for good. | 12 / 7 s |
| 0:15–0:30 | 02 · Check before you pay | Motion: six chapter titles appear one by one in gold, left |  | This fork checks the name before you pay, and can ask over the Nym mixnet. | 15 / 15 s |
| 0:30–0:44 | Names checked over Nym | `zns-name-lookup.mp4` 14.0–21.0 s at 1x (looking up, then the row with the address and "via Nym"), hold the last frame | Android emulator, mainnet | With private lookups on, the name travels the Nym mixnet. The name server sees a Nym exit address. | 18 / 14 s |
| 0:44–0:57 | Look-alike and hidden characters | NOT RECORDED. Record on the emulator: type `аaron.zec` with a Cyrillic `а`, the row says "Letters from another alphabet". Until then a text card, no phone | Android emulator, mainnet (after recording) | A name with a letter from another alphabet is flagged, and nothing is looked up. | 15 / 13 s |
| 0:57–1:10 | The QR label is not trusted | `zns-qr-label.mp4` 2.0–14.0 s (3.5 s "Checking aaron.zec from this QR", 7.5 s the red row). Why? is never opened in this clip | Android emulator, mainnet | A payment link can call itself aaron dot zec. Zingo checks that label and waits for a tick. | 18 / 13 s |
| 1:10–1:24 | Your contacts and the 4 words | Still `A1-zingo-fund-review.png` ("Check by voice: truck · cotton · meteor · pillow"). The contact re-check was not recorded | Android emulator, testnet | The review shows four words from the address. Read them to the recipient to check it. | 16 / 14 s |
| 1:24–1:38 | A shop invoice is an invoice | Stills `docs/img/testnet-z-invoice-fixed.png` (Invoice #8 · 300 ₸ · dukeni-almaty), then `docs/img/rc3-history-invoice-tag.png` | Android emulator, testnet | A shop invoice reads as an invoice, with its amount, its shop and its code. | 15 / 14 s |
| 1:38–1:50 | Match names locally | Stills `docs/img/live-local-registry-send.png` (`aaron.zec` via Nym), then `docs/img/live-local-registry-settings.png` ("439 names in memory, downloaded over Nym. SHA-256 1b9efb1b6f9ba737", "ZNS indexer: 10, over Nym: 10", "zcash.me: 0"). Text left: "439 names, 5 pages, over Nym" | Android emulator, mainnet | Optionally, Zingo downloads all 439 names over Nym and matches them on the phone. | 14 / 12 s |
| 1:50–2:05 | 03 · A real payment | Stills `docs/img/testnet-b3-zingo-review.png` → `docs/img/testnet-b5a-zingo-nym-timeout.png` → `docs/img/testnet-b5-zingo-sent.png`, then `B6-zingo-tx.png` cropped to the Transaction ID row (`7001c6…59cde7`) | Android emulator, testnet | A testnet payment over Nym. The first try failed, and no coins left. The second confirmed in three blocks. | 19 / 15 s |
| 2:05–2:13 | 3723 tests pass | Text left: "439 suites, 3723 tests pass at 5882a85" and the own/upstream line from `scripts/count-own-tests.sh` (rerun at 5882a85 before recording). Right: README "What is proven" in a browser |  | Every security statement names the test behind it. | 8 / 8 s |
| 2:13–2:20 | Check it in 5 minutes | README "Check it in 5 minutes (no phone needed)" in a browser, the three commands |  | Three commands check it in five minutes, with no phone. | 10 / 7 s |
| 2:20–2:40 | 04 · Who learns what | Motion: the README table with three columns lit one by one: private lookups off, on, Match names locally |  | Lookups off: the server sees the name and your IP. With Nym, it sees the name only. Matching locally, it sees a download. | 23 / 20 s |
| 2:40–2:55 | Not proven yet | Text card: "Not proven: a physical phone, iOS, the review warnings on a device." Last line: "Voice: ElevenLabs via vidIQ. Code: with Claude." |  | Not proven yet: a physical phone and iOS. Voice by ElevenLabs. Code written with Claude. | 15 / 15 s |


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

The two clips and `A1`, `B6` sit in the session scratchpad `/private/tmp/claude-501/s/884174938128/scratchpad/shots/`, which a reboot clears. Copy them to the video project before editing.

## Not recorded

- Look-alike names (0:44). No recording of `аaron.zec` exists.
- The address book re-check of a saved name (1:10). Only the four words are on screen.
- Match names locally (1:38) has stills only, no clip.
- The review warnings (the pin, the Zcash.me note, the request label row) on a device. Not shown, and listed as not proven at 2:40.
- `B7-cashier-paid8.png` shows the Unstoppable cashier, a separate project. It is left out.

## Numbers on screen

- `7001c619…b959cde7`: [docs/RUN-TESTNET-2026-12-19.md](docs/RUN-TESTNET-2026-12-19.md).
- 439 suites and 3723 tests at `5882a85`: the coordinator's full run. Its log is not kept here.
- The own/upstream split: run `bash scripts/count-own-tests.sh` at `5882a85` and copy its lines. At `6843cf7` it printed 103 of 439 test files added after upstream, and 773 call sites in them plus 48 net in upstream files, of 2893.
