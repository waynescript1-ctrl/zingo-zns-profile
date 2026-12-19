# Zcash.me profile check before a payment to a ZNS name

Zingo resolves `alice.zcash` and `alice.zec` through the Zcash Name Service and resolves the name again before the review. Zcash.me keeps a second registry of usernames, each with an address and a verification flag. One name can belong to two people across the two registries. This change looks up the Zcash.me profile with the same username on mainnet and shows on the review whether the profile holds the payment address and whether Zcash.me verified it. The payment goes to the address the ZNS recheck returned.

## What the user sees

| Situation | Review |
| --- | --- |
| The profile holds the payment address, verified | Info note with the display name, the username and up to four profile links as text |
| The profile holds the payment address, unverified | Info note saying Zcash.me has no verification for it yet |
| The profile holds another address | Warning that the name may belong to two people. The payment goes to the ZNS address |
| Zcash.me did not answer in 5 s | Muted caption |
| No profile | Nothing |

The change also adds these screens and lines.

- Address pins. After a payment to a name, the wallet keeps a SHA-256 fingerprint of the address paid. When ZNS later gives another address, the review shows a warning with a Forget action. The address book offers Forget on the contact row.
- Check my name on Receive asks both registries where payments to the user's own name go and compares each answer with the wallet's addresses.
- The payment detail in History shows what Zcash.me said at send time.
- The address book shows the last known Zcash.me outcome under each contact with a ZNS name, from the lookup cache and the send records, with Check now. Opening the book sends no request.
- The recipient field cleans pasted names (edge spaces, zero-width characters, wide dots, a closing dot, any case). A name with letters from another alphabet gets its own row and reaches no registry. A bare word that starts like an address (`t1`, `t3`, `tm`, `tex`, `u1`, `utest`, `zs`, `ztestsapling` and the regtest forms) is never looked up as a name, so an address typed one character at a time never reaches the indexer; `tmax.zec` with its suffix is still a name.
- AQ1 fund memos (`AQ1|<slug>|...`) get a hint on the review when the fund ledger would read them as foreign, a tag in History and the payment detail, a Fund memos filter, a line for a payment URI, and the donor code with a copy action after the send.
- With the Fund memos filter on, a field over the History list finds the donations and votes of a donor code typed or pasted from a receipt (`XXXX-XXXX-X`). It ignores case, spaces and dashes, reads I and L as 1 and O as 0, and takes a group of four or the code without its check symbol. A wrong check symbol adds one line, Check symbol does not match.
- With the Fund memos filter on, a Campaigns block over the list sums the donations of each campaign in ZEC, received and sent by this wallet on separate lines, for the five largest campaigns and a count of the rest. A transfer counts once, under the campaign of its first fund memo, as the memo journal of the Android fork counts it. A tap on a campaign narrows the list to it and shows a chip with Clear, which a screen reader reads as "Campaign <slug>, tap to clear".
- Settings → Privacy & Security gains Check names on Zcash.me, on by default and shown on mainnet.
- Kazakh joins the language picker with a full catalog and the date-fns `kk` locale.

## Privacy

The Zcash.me request is `GET https://zcash.me/api/lookup/<username>` with the bare username in lower case. It leaves the phone 400 ms after the recipient field settles on a ZNS name, at the review (served from the same cached request), on Check in Check my name and on Check now in the address book. The address, the amount and the memo stay on the device. A username must match `^[A-Za-z0-9_-]{1,62}$` before lower-casing, which keeps look-alike letters off the network. With the switch off, no screen sends a request to zcash.me.

The client takes only a 200 answer with `application/json` and at most 64 KB of body. It strips control characters and bidi marks from every shown field, cuts the display name to 64 characters, keeps `https://` links only and shows them as text. The cache holds up to 200 usernames for ten minutes in memory. Every request takes an `AbortSignal`, and Send aborts on unmount and on a recipient change.

Pins live under `zns:pins:<wallet id>` and send records under `zcashme:sent:<wallet id>` in the app's key-value store. Both hold no address and leave with the wallet.

## Commits

Each commit builds with `tsc` and passes the jest suites of its area.

1. `feat(i18n)`: Kazakh catalog, the catalog keys of the series in all six languages, and one Swap hop note key in place of three.
2. `feat(zns)`: `parseTypedName`, `zcashMeUsername` and the lookup client with cache and abort.
3. `feat(settings)`: the Check names on Zcash.me switch.
4. `feat(zns)`: the pin and send record stores, cleared with the wallet.
5. `feat(aq1)`: the AQ1 parser, with 72 vectors produced by the fund's own `core/memo.py` (`scripts/aq1-vectors/generate.py`).
6. `feat(confirm)`: the Zcash.me, pin and AQ1 notes on the review.
7. `feat(send)`: the prefetch, the pin check, the name input rules and the send records.
8. `feat(computing)`: the donor code after a send.
9. `feat(history)`: AQ1 tags, the Fund memos filter and the Zcash.me line in the payment detail.
10. `feat(receive)`: Check my name.
11. `feat(addressbook)`: the Zcash.me line, Check now and Forget.
12. `chore(storybook)`: stories for the new components and a Locale toolbar switch in the web Storybook.
13. `feat(history)`: the donor code search under the Fund memos filter, with its strings in all six languages.
14. `chore(storybook)`: a story for the donor code search.
15. `test(history)`: 46 donor search vectors in `__mocks__/dataMocks/donorSearchVectors.json`, each with the code it names and the codes it finds.
16. `feat(history)`: the campaign sums in zatoshis, with table tests for several memos per transfer.
17. `feat(history)`: the Campaigns block and the campaign chip, with their strings in all six languages.
18. `chore(storybook)`: a story for the campaign totals.
19. `fix(zns)`: a bare word that starts like an address is never looked up as a name.
20. `fix(history)`: the screen reader label of the campaign chip, in all six languages.

## How to verify

```
npx jest                       # 370 suites, 2877 tests
npx tsc --noEmit
npx eslint .
yarn storybook:web             # Send/Zcash.me note, Send/ZNS pin note, Send/AQ1 memo hint,
                               # Send/Recipient field, Receive/Check my name,
                               # AddressBook/Zcash.me line, LoadedApp/ValueTransferDetail,
                               # History/Donor code search, History/Campaign totals
```

The lookup tests run against a fetch stub and cover 404, 500, a thrown fetch, a malformed body, another content type, a body over 64 KB, bidi overrides, an overlong display name, a foreign username, the cache, abort with one and two callers, and look-alike names. `SendConfirm.zcashMe.flow` drives Send with the real lookup and checks each review note. The response fields were checked against the live API on 2026-12-18.
