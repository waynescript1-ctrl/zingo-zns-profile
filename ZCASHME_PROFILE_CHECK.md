# Zcash.me profile check before a payment to a ZNS name

Branch `zcashme-profile-check` of [waynescript1-ctrl/zingo-zns-profile](https://github.com/waynescript1-ctrl/zingo-zns-profile), a fork of [zingolabs/zingo-mobile](https://github.com/zingolabs/zingo-mobile) based on `dev` at `93dc58a`.

A ZNS name maps to an address, and a person is known by a profile. Zingo resolves `alice.zcash` or `alice.zec` through the Zcash Name Service. Right before the review screen it resolves the name again, past the cache: the name of a saved contact or the name the user typed. When a typed name points to another address by then, the new address goes into the recipient field, nothing is sent and the review waits for another press. Zcash.me keeps a second registry of usernames, each with an address and a verification flag, and one name can belong to two people across the two registries. The ZNS indexer runs on `light.zcash.me`, and the two registries count as one operator: the check catches a mix-up between two people and gives no second opinion against that operator. On mainnet, before the user confirms a payment to a ZNS name, this branch looks up the Zcash.me profile with the same username and shows on the review whether the profile holds the payment address and whether Zcash.me verified it. The payment goes to the address the ZNS recheck returned, whatever Zcash.me says. The note helps a person notice that `alice.zcash` might belong to someone other than the Alice they know from Zcash.me.

[![Zingo · Zcash.me profile check](docs/zcashme-check/video/poster.jpg)](docs/zcashme-check/video/zingo-zcashme-check.mp4)

[Watch the 76-second video](docs/zcashme-check/video/zingo-zcashme-check.mp4), with subtitles in [English](docs/zcashme-check/video/zingo-zcashme-check.en.srt), [Kazakh](docs/zcashme-check/video/zingo-zcashme-check.kk.srt) and [Russian](docs/zcashme-check/video/zingo-zcashme-check.ru.srt).

## What it does

| Situation | What Zingo shows | Screen |
| --- | --- | --- |
| The profile holds the payment address and Zcash.me verified it | Info note on the review: "Zcash.me: Alice (@alice) verified this address", with up to four profile links (platform and handle, as text) | <img src="docs/zcashme-check/verified.png" width="300" alt="Info note: Zcash.me verified this address, with profile links"> |
| The profile holds the payment address, unverified | Info note: the profile lists this address, and Zcash.me has no verification for it yet | <img src="docs/zcashme-check/unverified.png" width="300" alt="Info note: the profile lists this address without verification"> |
| The profile holds another address | Warning: Zcash.me and ZNS are two registries and the name may belong to two people. A line names both short addresses, and Send waits for the tick. The payment goes to the ZNS address. The screen on the right predates the tick box | <img src="docs/zcashme-check/other-address.png" width="300" alt="Warning: the Zcash.me profile holds another address"> |
| Zcash.me did not answer in time (5 s, 30 s over the Nym mixnet) | Muted caption under the details | <img src="docs/zcashme-check/unchecked.png" width="300" alt="Muted caption: Zcash.me did not answer"> |
| The name pointed to a different address when the user last paid it | Warning banner, with Forget this name's saved address and the box "I checked the new address with the recipient" under it. The send button waits for the tick, Forget included | <img src="docs/zcashme-check/zns-pin-changed.png" width="300" alt="Warning banner: alice.zcash pointed to a different address when you last paid it, with the Forget action under it"> |
| ZNS shows a newer registration of the name than at the last payment, at the same address or another one | Warning banner "This name was registered again since your last payment" with a tick box. The send button waits for the tick | Storybook story *Send/ZNS pin note → Reregistered, ReregisteredMoved* |
| A saved contact's name now points to a new address | The contact warning with the box "I checked the new address with the recipient". The send button waits for the tick | Storybook story *Send/ZNS pin note* shows the same tick box |
| The recipient is transparent, a memo was left out for it, or a lookup went over clearnet | One note "What this payment shows", one line per case. Nothing when no case applies | Storybook story *Send/Payment leaks note → Transparent, Clearnet, All* |
| The user opens the address book | Under each contact with a ZNS name, the last known Zcash.me outcome: this session's lookup, else the record of the last payment, else "no check yet". Check now asks Zcash.me again. Opening the book sends no request | <img src="docs/zcashme-check/contacts.png" width="300" alt="Four contacts with Zcash.me lines: verified, another address at send time, unverified at send time, no check yet, each with Check now"> |
| The user types a name with a letter from another alphabet, such as a Cyrillic `а` in `аlice.zec` | A "Letters from another alphabet" row under the field. The name reaches no registry | <img src="docs/zcashme-check/name-lookalike.png" width="300" alt="Recipient field with alice.zec typed with a Cyrillic a, and the Letters from another alphabet row"> |
| The user types a Latin name that reads like a saved or paid one, such as `rnaria` with `maria` saved or `a1ice` after a payment to `alice` | A "Looks like maria" row under the field that names both names. The name reaches no registry | Storybook story *Send/Recipient field → LooksLikeKnownName* |
| The memo starts with `AQ1\|` and the fund ledger reads it as foreign | Muted caption under the details. The send button keeps its state | <img src="docs/zcashme-check/aq1-malformed.png" width="300" alt="Muted caption: the memo breaks the AQ1 fund format"> |
| A donation or a vote was sent | The donor code with a copy action on the sending screen | <img src="docs/zcashme-check/donor-code.png" width="200" alt="In the mempool, donor code 7KQ2M9XD with a copy action"> |
| The Fund memos filter is on and the user types the donor code from a receipt | A donor code field over the list keeps the donations and votes with that code. A wrong check symbol adds one line, Check symbol does not match | <img src="docs/zcashme-check/donor-search-mismatch.png" width="300" alt="Donor code field with 7KQ2-M9XD-Z and the line Check symbol does not match"> |
| The Fund memos filter is on | A Campaigns block over the list, one line per campaign with the donations received and the user's own donations in ZEC. A tap on a line keeps that campaign's transfers and shows it as a chip with Clear. A screen reader reads the chip as "Campaign baspana-almaty, tap to clear" | <img src="docs/zcashme-check/campaign-totals.png" width="300" alt="Campaigns block with five campaign lines and 1 more"> |
| The owner of a name taps Check my name on Receive | One line per registry: accent with a check mark when the name points to this wallet | <img src="docs/zcashme-check/check-name-here.png" width="300" alt="Two accent lines with check marks for ZNS and Zcash.me"> |
| The user picks Қазақша in Settings → Language | Every screen in Kazakh, the notes and lines above included. See [Қазақша](#қазақша) | <img src="docs/zcashme-check/kk/contacts.png" width="300" alt="The address book Zcash.me lines in Kazakh"> |

A name with no Zcash.me profile shows nothing on the review.

Each image is the real component rendered by the repository's web Storybook with sample data.

## How to try

```
yarn storybook:web             # Storybook on http://localhost:6006
npx jest zcashMe ZcashMe znsPin znsName aq1Memo donorCodeSearch campaignTotals CampaignTotals nameSelfCheck CheckName
```

| Story | States | Image |
| --- | --- | --- |
| *Send/Zcash.me note* | Verified, Unverified, OtherAddress, Unchecked | <img src="docs/zcashme-check/all-four.png" width="260" alt="The four notes, top to bottom: verified, unverified, another address, no answer"> |
| *Send/ZNS pin note* | Changed, Acknowledged, Reregistered, ReregisteredMoved | [zns-pin-changed.png](docs/zcashme-check/zns-pin-changed.png) |
| *Send/Payment leaks note* | Transparent, Clearnet, All | No capture |
| *Send/AQ1 memo hint* | Malformed, ReplyTo | [aq1-malformed.png](docs/zcashme-check/aq1-malformed.png), <img src="docs/zcashme-check/aq1-reply-to.png" width="300" alt="Muted caption: the reply-to address breaks this AQ1 memo"> |
| *LoadedApp/ComputingTx* | DonationInMempool | [donor-code.png](docs/zcashme-check/donor-code.png) |
| *LoadedApp/ValueTransferDetail* | ReceivedDonation, SentAnchor | <img src="docs/zcashme-check/detail-donation.png" width="200" alt="Donation tag with baspana-almaty and the donor code"> <img src="docs/zcashme-check/detail-anchor.png" width="200" alt="Anchor tag with baspana-almaty and P3"> |
| *AddressBook/Zcash.me line* | Contacts | [contacts.png](docs/zcashme-check/contacts.png) |
| *History/Donor code search* | Empty, Receipt, Mismatch | [donor-search-mismatch.png](docs/zcashme-check/donor-search-mismatch.png) |
| *History/Campaign totals* | Totals, Chosen | [campaign-totals.png](docs/zcashme-check/campaign-totals.png) |
| *Send/Recipient field* | Lookalike, LooksLikeKnownName | [name-lookalike.png](docs/zcashme-check/name-lookalike.png) |
| *Receive/Check my name* | Empty (type a name and press Check) | [check-name-here.png](docs/zcashme-check/check-name-here.png), <img src="docs/zcashme-check/check-name-elsewhere.png" width="300" alt="ZNS line with a check mark, Zcash.me line in danger with a cross"> |

`all-four.png` is the *Send/Zcash.me note* story at 390 px width. The other images were captured with `yarn build-storybook`, then Playwright's Chromium at 390 px width and three times the pixel density. The Check my name captures typed `alice` into the story and pressed Check, with the ZNS indexer and Zcash.me answers served by the capture script.

### Қазақша

The web Storybook has a Locale toolbar switch. `&globals=locale:kk` in a story URL renders it with the Kazakh catalog. These captures were made that way, with the same method and size:

| | | |
| --- | --- | --- |
| <img src="docs/zcashme-check/kk/verified.png" width="260" alt="Verified note in Kazakh"> | <img src="docs/zcashme-check/kk/unverified.png" width="260" alt="Unverified note in Kazakh"> | <img src="docs/zcashme-check/kk/other-address.png" width="260" alt="Another address warning in Kazakh"> |
| <img src="docs/zcashme-check/kk/zns-pin-changed.png" width="260" alt="Pinned name moved, in Kazakh, with the Forget action"> | <img src="docs/zcashme-check/kk/check-name-here.png" width="260" alt="Check my name in Kazakh, both registries point to this wallet"> | <img src="docs/zcashme-check/kk/donor-code.png" width="180" alt="Sending screen in Kazakh with the donor code"> |
| <img src="docs/zcashme-check/kk/contacts.png" width="260" alt="Address book Zcash.me lines in Kazakh"> | <img src="docs/zcashme-check/kk/name-lookalike.png" width="260" alt="Letters from another alphabet row in Kazakh"> | <img src="docs/zcashme-check/kk/campaign-totals.png" width="260" alt="Campaigns block in Kazakh"> |
| <img src="docs/zcashme-check/kk/donor-search-mismatch.png" width="260" alt="Donor code field in Kazakh with 7KQ2-M9XD-Z and the check symbol line"> | <img src="docs/zcashme-check/kk/campaign-chip.png" width="260" alt="The chosen campaign chip with Clear, in Kazakh"> | |

## How it works

### Request flow

- `app/uris/zcashMeProfile.ts`: `lookupZcashMe(username)` calls `GET https://zcash.me/api/lookup/<username>`, with a 5 s abort over clearnet and 30 s over the Nym mixnet. It never throws. `parseZcashMeProfile` keeps `address`, `address_verified` (only a literal `true` counts), `last_verified_at`, `display_name` and at most four `https://` links. `zcashMeCheckFor` compares the profile address with the payment address.
- `screens/Send/Send.tsx`: on mainnet, the lookup starts 400 ms after the user picks a ZNS name or a contact saved with one. A typed name the resolver found sends nothing to zcash.me until the user picks it. The review runs the lookup again together with the existing ZNS recheck and reads the cached answer. It uses the name the recheck found when the contact was matched by address. The result goes to the Confirm route as `zcashMe`.
- `screens/Confirm/components/ZcashMeNote.tsx`: renders the note with the existing `Banner` and `Text` components.

A call to the live API from a shell on 2026-12-18 returned 200 with `address`, `address_verified`, `last_verified_at` and `links` for `/api/lookup/zcash`, and 404 for an unknown name. Its output is not kept in this repository. The tests use answers of the same form.

### Cache, abort and prefetch

`lookupZcashMe` keeps each answer in memory for ten minutes, keyed by the normalized username, for up to 200 usernames. Two lookups of one name on the way to the review, overlapping ones included, send one request. A profile and a missing name are cached. A failed or aborted lookup is dropped, and the next one asks again. The cache lives in the JS heap and is never written to disk.

`lookupZcashMe` takes an `AbortSignal`. Send opens one `AbortController` per review check, passes its signal to both lookups and reads it again after the ZNS recheck. Send aborts it when the screen unmounts and when the address field changes. The prefetch on the Send screen has its own controller with the same two triggers, and a name that changes within 400 ms sends no request. An aborted check opens no review and sets no state after unmount. The shared request stops once no caller waits on it.

### Name normalization

`zcashMeUsername` trims the text, drops a trailing `.zcash` or `.zec` (the suffixes the ZNS resolver accepts), checks the rest against `^[A-Za-z0-9_-]{1,62}$` and only then lower-cases it. `ALICE.zcash` and ` alice ` become `alice`. A Cyrillic `а`, a Kelvin sign `K` or a dotted capital `İ` fails the ASCII rule before lower-casing can turn it into a Latin letter, and the name remains on the device. A name like `a/b`, `../x` or `\u212Aelvin` never leaves the device. A Zcash.me username and a ZNS name match by exact text after normalization.

The recipient field reads a name through `parseTypedName` in `app/uris/znsName.ts`. It drops spaces, NBSP and zero-width characters at both ends, reads `．`, `。` and `｡` as a dot, drops one closing dot and matches the suffix in any case: `\u200BPepe.ZEC.` looks up `pepe.zec`. The a–z rule runs before lower-casing, which keeps a Kelvin sign out of `kelvin.zec`. A name with the suffix, or a Latin name, that holds a Cyrillic, full-width or other non-ASCII letter shows a "Letters from another alphabet" row and reaches no registry. A Latin name that reads like a name the user knows shows a "Looks like" row and reaches no registry. `app/uris/confusable.ts` folds `rn` to `m`, `vv` to `w`, `0` to `o`, and `1` and `i` to `l`, and compares the result with the Zcash labels of the address book that pass the ZNS rule, the ZNS names saved with them and the names of the pins. A name equal to a known one is looked up as before. A bare word that starts like an address (`t1`, `t3`, `tm`, `tex`, `u1`, `utest`, `uregtest`, `zs`, `ztestsapling`, `zregtestsapling`) is never looked up as a name, whatever its length, so an address typed one character at a time never reaches the indexer as `<prefix>.zec`. With the suffix such a word is a name: `tmax.zec` looks up `tmax.zec`. A `zcash:` URI is never a name.

### Response hardening

The lookup takes only a 200 answer with an `application/json` content type and at most 64 KB of body, by the `Content-Length` header and by the text it reads. Anything else reads as no answer. Every shown field loses C0 and C1 control characters and the bidi marks, embeddings, overrides and isolates (U+061C, U+200E, U+200F, U+202A to U+202E, U+2066 to U+2069). The display name is cut to 64 characters, a link whose address holds such a character is dropped, and the review shows the username Zingo asked for, whatever the answer says. A profile can't reverse or reorder the text of the review.

Profile links are shown as text and are not tappable. Only `https://` links are kept. The profile image URL is ignored, which avoids a second request to a third host.

### Address pins

Zingo pins the address of a ZNS name on first use. After each completed payment to a name, the wallet keeps the first 32 hex digits of the SHA-256 of the address paid under the bare name. The Zcash.me outcome changes the review note and leaves the pin alone. The user saw every warning and chose to pay. The pins live in the app's key-value store under `zns:pins:<wallet id>`, hold fingerprints only, and leave with the wallet.

Before the next review of a payment to the same name, Send reads the pins together with the Zcash.me lookup. When ZNS now gives another address, the review shows a warning banner in the style of the Zcash.me notes: the name pointed to a different address when the user last paid it. When the saved contact also moved, the existing contact warning takes its place. Under the banner sits a tick box, "I checked the new address with the recipient", in the style of the memo check on the swap review. The send button is disabled until the user ticks it, and the completed payment moves the pin to the new address. Under the banner, Forget this name's saved address drops the pin and confirms it in a snackbar. It covers names that have no contact. A store that fails to read gives an unpinned check, and a pin that fails to write leaves the payment as it is.

A pin also keeps the registration of the name at the payment: the txid and the height of the indexer event that gave the name to its holder. zcashname-sdk 0.12.0 returns `txid`, `height` and `lastAction` with each registration. The live mainnet indexer writes the action in lower case (`claim`, `update`, and `sale`, `list`, `delist`, `release` in its events), and its `txid` is the one of the last action. An `update` keeps the holder. For a name whose last action kept the holder, Zingo asks the indexer for the name's events (`events`, 50 per page) on the same route as the lookup and takes the newest one that gave the name to a holder. When ZNS later names another registration, the review shows "This name was registered again since your last payment", at the same address too, and the send button waits for the tick. A pin written before this change holds a bare fingerprint. It reads as a pin without a registration, shows no registration warning, and takes the registration at the next payment. A payment whose lookup named no registration keeps the one pinned before.

Forget this name's saved address drops the pin and the Forget action. The warning and the tick box remain on that review, and the send button still waits for the tick. When a saved contact's name now points to a new address, the contact warning carries the same tick box, and the payment to the new address waits for it.

An open contact row in the address book offers Forget when the contact's ZNS name holds a pin. The action drops the pin and confirms it in a snackbar. The picker mode hides it.

### What this payment shows

The review lists what the payment shows outside the wallet, in one note under the details, with one line per case that applies. A transparent recipient (`t…` or `tex…`) puts the amount and the address on the public chain. A transparent address carries no memo: Send leaves out a memo or a reply-to address the user asked for and shows it on the review. A name lookup over clearnet showed the name and the IP address to the ZNS indexer. A Zcash.me profile fetched over clearnet showed them to zcash.me. With none of these the note is absent. The note replaces the earlier transparent warning, informs, and leaves the send button as it is. The list comes from `app/uris/paymentLeaks.ts`, and a screen reader reads the title and every line as one summary.

### Check my name

On mainnet, Receive shows Check my name under the address card. The owner of a name types it, bare or with `.zcash` or `.zec`, and Zingo asks both registries in parallel: a fresh ZNS resolve and the Zcash.me lookup. Each address that comes back goes through the wallet's own address check, the same one Verify uses, which covers every unified, Sapling and transparent address of the wallet.

| Registry answer | Line |
| --- | --- |
| points to this wallet | accent, with a check mark. Zcash.me also says whether it verified the address |
| points to another wallet | danger, with a cross |
| no such name or profile | muted |
| no answer in time | muted |

The name goes through the same rule as the payment check. A name outside `^[A-Za-z0-9_-]{1,62}$` reaches no registry and the field shows an error. A Zcash.me username with `_` or upper case reaches Zcash.me only, because ZNS names hold lower-case letters and digits. The comparison lives in `app/uris/nameSelfCheck.ts` and knows nothing about display.

After a check that finds the ZNS name on an address of this wallet, the card of that address offers Request with my name. The sheet shows a ZIP-321 request, `zcash:<address>?label=alice.zcash`, as a QR code with Copy. A payer's wallet that reads the label can resolve the name and compare it with the address. The offer uses the answer the check already got and sends no request of its own. It shows only on the card of the address the name resolves to. The answer lives in memory and is gone after a restart. Nothing is stored. The rule lives in `app/uris/nameRequest.ts`.

### Zcash.me outcome in the payment detail

A sent payment to a ZNS name keeps what Zcash.me said at the review: the outcome and the username, stored under each txid of the send in `zcashme:sent:<wallet id>`. The store keeps the newest 200 records, holds no address, and leaves with the wallet. The payment detail in History shows one line under its rows, for example "Zcash.me: verified profile @alice at send time." A payment without a Zcash.me profile keeps no record.

### Zcash.me outcome in the address book

Each contact with a ZNS name shows one line under its name and address. The line comes from what the app already holds: the settled answer in the lookup cache, else the newest send record for that username. A name with neither shows "Zcash.me: no check of @alice yet." Opening the book reads the cache and the store and sends no request. Check now runs the same lookup as the review and replaces the line with its answer. With the switch off, Check now leaves the row and a name without a record shows no line. A testnet wallet and the book opened to pick an address show no line. The choice of outcome lives in `app/uris/contactZcashMe.ts` and knows nothing about display.

A contact whose ZNS name has a pin also shows a reminder when the name was not paid or checked for more than 30 days: "{name} has not been checked in the last 30 days", with Check again. The day of each payment to a name and of each check that found the address paid is kept under `zns:checked:<wallet id>` as a UTC day number per bare name, and leaves with the wallet. A pin written before this store existed has no day and shows the reminder. Opening the book sends nothing. Check again runs the check that runs right before the review, on the route of the Private lookups setting, and compares the answer with the pin: the address paid records today, another address or a new registration warns, a name nobody holds says so, and no answer offers the button again. The rule lives in `app/uris/znsRecheckDue.ts`.

### ZNS names in History

With Settings → Privacy & Security → Show names in history on, a sent payment to a unified address that is not a contact shows the ZNS name of that address in its History row and in its payment detail, as `alice.zcash` in place of the shortened address. The detail adds a "ZNS name" row under "To". A name that came over the mixnet carries "via Nym", in the row's line and in Nym green after the detail value.

`app/uris/reverseZns.ts` asks the indexer which names point to the address. Over clearnet it calls zcashname-sdk's `resolveAddress(address, 5)`. With private lookups on it sends the same JSON-RPC `resolve` call, with the address as the query, through `lookup()` in `app/uris/lookupRoute.ts`, with no clearnet retry. It then resolves up to three of the returned names forward with `resolveZnsName`, on the same route, and keeps the first whose address equals the History address. A name the indexer lists for the address but resolves to another address never shows. A row asks for its address when it renders. The queue runs two addresses at a time, asks each address once, and caches the answer in memory for 30 minutes per network (a failure for 1 minute). Changing either switch empties the cache. Transparent and Sapling addresses get no request, because ZNS registrations hold unified addresses only. A received payment carries no sender address and shows no name.

The switch is off by default and separate from Private lookups. A reverse lookup hands the indexer the list of addresses the wallet paid, and the mixnet hides who asks, not that list. It shows on mainnet and testnet.

### Address words

Receive, an open contact row in the address book and the review before a payment show four words for the address: "Check by voice: thunder · chess · ocean · galaxy". On Receive and in the address book the note under them reads "Read these words to the other person over the phone. If they see the same words, the address is the same." Each word is one of the first four bytes of the SHA-256 of the address, looked up in a list of 256 nouns. The address is trimmed first, and a bech32 or unified address written in one case is lowered. English, Russian and Kazakh have their own lists. Spanish, Portuguese and Turkish use the English one. Any two words of a list differ by at least two letters, and no word holds a hidden or bidi character. The words take 32 bits. They catch a mistyped or swapped address, and an attacker who generates about 4 billion addresses can match them. The words are computed on the phone and sent nowhere. The code is in `app/uris/addressWords.ts` and `ui/widgets/AddressWords.tsx`.

## Privacy and security

The Zcash.me request carries the bare username, in lower case. With the switch on it leaves the phone 400 ms after the user picks a ZNS name or a contact saved with one on Send, at the review (served from the same cached request), when the user presses the one-time check on the review, when the owner presses Check in Check my name, and when the user presses Check now in the address book. A name typed and found, but not picked, sends nothing to zcash.me. The address, the amount and the memo never reach zcash.me. By default the request goes over clearnet, the same path Zingo already takes for the ZNS indexer, and zcash.me sees the IP address with the name. The pins and the send records live in the app's key-value store on the device.

Settings → Privacy & Security holds Check names on Zcash.me, shown on mainnet. It is off for a new wallet, and a wallet that saved it on keeps it on. With the switch off, Send, Check my name and the address book send no request to zcash.me. The review shows a "Check @alice on Zcash.me" button and sends the request only when the user presses it, Check my name shows the ZNS line alone, and the address book offers no Check now. The setting lives in the app's settings file with the other switches.

The check runs on mainnet only. Zcash.me profiles hold mainnet addresses, and on testnet the comparison would always say "another address".

Settings → Privacy & Security → Private lookups (Nym), off by default, shown on mainnet where the app can send a lookup over the mixnet (Android), and while it is on, sends the Zcash.me GET and the ZNS `resolve` POST through the Nym proxy that zingolib runs in the app. zcash.me and the indexer then see a Nym exit address. A request the mixnet cannot carry fails. The recipient field shows "Could not reach the name service through the mixnet, and nothing went out over the open internet. Paying by name is not possible now: tap to retry, or paste the address instead." The review's caption, Check my name and the address book's Check now name the mixnet. The name check right before the review waits 33 s over the mixnet. The switch appears where the app can send a lookup over the mixnet (Android, not iOS), and remains visible while the setting is on. Zingo never resends it over clearnet. Public Wi-Fi mode, next to it, turns Private lookups (Nym) on and Check names on Zcash.me off in one switch and puts both back when turned off. Settings also counts the requests of this app session to the ZNS indexer and to zcash.me, in memory, as numbers only. A profile that came over the mixnet carries a "via Nym" tag on the review. The trust model and the runs over the real mixnet are in [docs/nym/README.md](docs/nym/README.md) and [docs/nym/RUN-2026-12-19.md](docs/nym/RUN-2026-12-19.md).

With Private lookups (Nym) off, the ZNS indexer request depends on the chain alone. It goes over clearnet on mainnet and testnet, whatever the mixnet state. A bare word that starts like an address goes to neither server (see [Name normalization](#name-normalization)). The Zcash.me lookup follows the same rule on mainnet and adds its own switch.

Settings → Match names locally (off by default, not in the `rc3` APK) resolves ZNS names against the whole registry downloaded to memory. The indexer receives requests for pages of the full list, and the typed name remains on the device. The download goes over Nym when Private lookups is on and direct when it is off. In that mode the typed name reaches one server, zcash.me, and Check names on Zcash.me turns that request off. [docs/WHO_LEARNS_WHAT.md](docs/WHO_LEARNS_WHAT.md#match-names-locally-a-third-mode).

## AQ1 fund memos

`app/utils/aq1Memo.ts` reads a memo the way the Ashyq Qor fund ledger (`core/memo.py`) reads it:

```
AQ1|<slug>|<donor code>|<note>                            donation
AQ1|<slug>|OUT|[P<id>|]<receipt>                          spend
AQ1|<slug>|VOTE|P<id>|<donor code>|yes|no|<level>.<key>   vote
AQ1|<slug>|PROP|P<id>|<sha256 hex>                        proposal anchor
```

The 72 test vectors were produced by `core/memo.py` itself, from the AQ1 draft vectors and extra edge cases (the 512-byte limit, Unicode look-alikes, Python whitespace rules, the reply-to suffix).

```
python3 -I scripts/aq1-vectors/generate.py <ashyq-qor checkout> __mocks__/dataMocks/aq1MemoVectors.json
```

The script runs the fund's own parser from that checkout and rewrites the file the tests read. The wallet differs from the ledger in one vector. The ledger's Python `$` accepts a slug that ends in a line break, `AQ1|fund\n|…`, and the wallet reads that memo as foreign and gives it no tag.

When the typed memo starts with `AQ1|`, the review parses the memo that goes on chain. A memo the ledger reads as foreign gets a muted caption under the details. A memo that only the reply-to address breaks (a vote or an anchor, where the address lands in the last field) gets its own caption. The send button keeps its state.

History reads each memo of a transfer with the same parser. A received donation or vote and a sent spend or anchor get a tag in the payment detail with the entry (Donation, Vote, Spend, Anchor), the campaign slug, and then the donor code or the proposal. The History row names the entry and the slug before the date, for example "Donation · baspana-almaty · Dec 3". The direction follows the ledger. The fund counts donations and votes when they arrive and spends and anchors when they leave. A spend or an anchor that the wallet sends to itself counts as leaving, the way the fund sends its anchors. A received spend or anchor keeps its plain memo and gets no tag. A donation or a vote that this wallet sent gets its own tag, Your donation or Your vote, in the neutral tone with the slug and the donor code. The counted entries keep the accent tone. The History filters sheet has a Fund memos chip that keeps the transfers with any of these tags.

With the Fund memos chip on, a field over the list finds a donor code from a receipt. It keeps the donations and votes, received or sent, whose donor code holds the typed code. The field reads the code with the rules of the memo journal in the Android fork. It ignores case, spaces and dashes, reads I and L as 1 and O as 0. One group of four characters is enough, and the check symbol is optional. A code with a check symbol counts only when the symbol matches. A wrong check symbol adds one line, Check symbol does not match, for a query with a digit or in the receipt form `XXXX-XXXX-X`. A word of nine letters gets no line. The rules live in `app/utils/donorCodeSearch.ts`. Both forks check the same 46 donor search vectors from `__mocks__/dataMocks/donorSearchVectors.json`.

Over the list, the Campaigns block sums the donations of each campaign the way the memo journal of the Android fork does when it is filtered. A transfer counts once, under the campaign of its first fund memo, with the direction rules of the tags: received donations on one line, the donations this wallet sent on a second. Failed transfers and transfers within the wallet add nothing. The block lists the five campaigns with the most ZEC received, then a count of the rest, and follows the donor code field. A tap on a campaign keeps the transfers tagged with it, votes and spends included. The sums live in `screens/History/campaignTotals.ts`, in zatoshis.

A `zcash:` payment URI (ZIP-321) whose memo is a donation or a vote adds one muted line under the memo field on Send, whether it was scanned, pasted or opened as a link from another app, for example "Donation to baspana-almaty · donor code in this request 7KQ2M9XD". The code comes from whoever made the request. The line reads the memo that goes on chain and leaves once the memo changes.

After a send whose memo is a donation or a vote, the sending screen shows the donor code with a copy action once the transaction exists. One line under it says that the fund's audit page lists the donation or the vote under this code. The code comes from the memo that went on chain, with the reply-to address. A vote that the reply-to address broke shows no code.

A donation whose note is `#<order> <amount> KZT`, the memo the Unstoppable fork's cashier writes, is a shop invoice. Send names the order, the tenge amount, the shop and the invoice code. The sending screen shows the invoice code with no audit line. History tags it Invoice when it arrives and Invoice payment when this wallet sent it, and the Campaigns block leaves it out. The rule lives in `app/utils/aq1Memo.ts`.

## Tests

```
npx jest                       # whole suite: 442 suites, 3743 tests at c95273d, 106 test files ours
npx tsc --noEmit               # clean
npx eslint .                   # 0 errors, 14 warnings in upstream files
```

The checks run as unit tests with a mocked network. One live call to the Zcash.me API was made from a shell, and its output is not kept in this repository. The new tests, by area:

Zcash.me lookup and the review note

- `__tests__/zcashMeProfile.unit.test.ts`: the request URL, parsing, 404 / 500 / thrown fetch / malformed body, hostile answers (another content type, a body over 64 KB, text that is not JSON, bidi overrides and control characters, an overlong display name, a foreign username), unsafe names never sent, link filtering, the verified flag, the four outcomes, name normalization and look-alike rejection, the ten-minute cache, abort with one and with two callers.
- `__tests__/Confirm.zcashMe.unit.tsx`: the review shows each note and shows nothing without a profile.
- `__tests__/Confirm.noteStories.unit.tsx`: the story args.

Send flow

- `__tests__/Send.znsCheck.unit.tsx`: the lookup runs for a ZNS payment on mainnet and is skipped without a name. Unmounting Send during the lookup aborts it, and a recipient change during the ZNS recheck opens no review. The existing tests now stub the lookup. It also covers the pins, the switch and the send records listed below.
- `__tests__/Send.zcashMePrefetch.unit.tsx`: nothing goes to zcash.me before the user picks a typed name, the lookup starts 400 ms after the pick and for a contact with a name, a name changed within 400 ms sends nothing, a new recipient and an unmount abort the prefetch, the switch off and testnet send nothing.
- `__tests__/SendConfirm.zcashMe.flow.unit.tsx`: Send runs the real lookup against a fetch stub, and the review it opens shows the verified, unverified, other-address and unchecked notes, no note for a missing profile and none with the switch off. One request serves the prefetch and the review.

Address pins

- `__tests__/znsPin.unit.test.ts` and `__tests__/znsPinStore.unit.test.ts`: the fingerprint, the first payment, the same and the changed address, the per-wallet store, two writes at once and damaged stored values.
- `__tests__/Send.znsCheck.unit.tsx` (pins): the review gets the pin outcome, a sent payment pins the address paid whatever Zcash.me said or with the check off, a store failure on read or write leaves the payment as it is.
- `__tests__/Confirm.znsPin.unit.tsx`, `__tests__/AddressBook.pin.unit.tsx`: the warning banner, both Forget actions, and the send button that waits for the tick.
- `__tests__/SendConfirm.znsPin.flow.unit.tsx`: Send opens the review with a changed pin and keeps running under it. Without the tick nothing is sent. With it the payment leaves and the name is pinned to the new address.
- `__tests__/Confirm.notesA11y.unit.tsx`: a screen reader reads the tick box as a checkbox with its words and its state.
- `__tests__/znsRegistration.unit.test.ts`: the registration of a record and of a page of events, the `events` request, one request for a registered name and two for an updated one, on clearnet and over the mixnet with no clearnet request.
- `__tests__/Send.typedName.unit.tsx`: a typed name carries its registration to the review, and the review gets the route of each lookup and the dropped memo. A found name with a transparent address says its payments are public, and a cached answer shows its age.
- `__tests__/Confirm.cachedAnswer.unit.tsx`: the review's line for a name with a transparent address, none for a pasted transparent address, and the age of a cached name or Zcash.me answer.
- `__tests__/Confirm.znsPin.unit.tsx` (registration and contact): the registration warning at the same and at another address, the tick it needs, and the tick under the contact warning.

What this payment shows

- `__tests__/paymentLeaks.unit.test.ts`: each line, the order, the empty list and the route of a Zcash.me answer.
- `__tests__/Confirm.leaks.unit.tsx`: each line on the review, no note when none applies, the screen reader label and the send button state.

Address book

- `__tests__/contactZcashMe.unit.test.ts`: the outcome of each cached answer, each send record, a name never checked, a contact without a name or with an unsafe one, a cache read that never starts a request, and the newest record per username.
- `__tests__/AddressBook.zcashMe.unit.tsx`: the line from a record with no request on open, a cached answer, Check now with an answer and without one, two checks at once, the switch off, testnet, pick mode, and the Check now label for a screen reader.
- `__tests__/ContactSheet.unmount.unit.tsx`: the contact sheet starts no address check and no ZNS lookup after it closes.

Address words

- `__tests__/addressWords.unit.test.ts`: fixed words for a unified and a transparent address in each language, the English fallback, case and spaces, 1000 random addresses without a shared set of words, the word lists, the imports of the module and the copy in six catalogs.
- `__tests__/AddressWords.screens.unit.tsx`: the words on the Receive card and screen, on an open contact row, none on a closed row, and the Russian words.
- `__tests__/Confirm.addressWords.unit.tsx`: the words of a unified and a transparent recipient on the review, without the note, and the send button state.
- `__tests__/Confirm.checkReport.unit.tsx`: the copied check report with its rows and the app version, no address or memo in it, and a row that reads like an address left out.

Recipient name input

- `__tests__/znsName.typed.unit.test.ts`: a table of typed and pasted names: case, edge spaces and zero-width characters, wide dots, a closing dot, address prefixes of any length, look-alike letters, URIs and very long input.
- `__tests__/Send.nameInput.unit.tsx`: Send looks up the cleaned name, shows the other-alphabet row without a request, asks no registry for a `zcash:` URI that carries a name, and sends no part of a unified, transparent, Sapling or TEX address typed one character at a time to ZNS or Zcash.me. A name that reads like a saved name or a pin shows the "Looks like" row with no request, and a known name or a name with no known twin is looked up.
- `__tests__/confusable.unit.test.ts`: the folded groups, Latin look-alikes of known names, names that pass, the known names taken from the address book and the pins, and no network request.

Check my name

- `__tests__/nameSelfCheck.unit.test.ts`: the name rule, each registry here, elsewhere, not found and without an answer, and no request for an unsafe name.
- `__tests__/CheckName.unit.tsx`: the sheet lines, the field error, the reset on a new name, the mainnet-only entry on the address card, the block height taken when the check ran, and a card QR code with the Share text and no address or balance.
- `__tests__/nameRequest.unit.test.ts`: the own name from each ZNS answer, the address it belongs to, and the request URI whose label the payer's label check reads as the name.
- `__tests__/Receive.nameRequest.unit.tsx`: no offer before a check, the offer and the copied request for the address the name resolves to, and no offer for another address of the wallet or another wallet.

Settings switch

- `__tests__/Settings.zcashMe.unit.tsx`, `__tests__/SettingsFileImpl.zcashMeCheck.ts`, `__tests__/Send.znsCheck.unit.tsx` (switch off), `__tests__/nameSelfCheck.unit.test.ts`, `__tests__/CheckName.unit.tsx`: the switch and its default, no request to zcash.me with the switch off.

Private lookups (Nym)

- `__tests__/lookupTransport.unit.test.ts`: the route for the setting, the deadline of each route, a mixnet failure, a thrown transport, a missing mixnet transport and a clearnet transport in the mixnet slot that never reach clearnet, an answer that reports another route, the deadline that aborts the fetch, the method, headers and body of a POST.
- `__tests__/lookupRoute.unit.test.ts`: the default wiring against a stand-in native module. A private lookup goes to `mixnetHttpRequest` with the 30 s deadline, a clearnet one to fetch, a missing method fails as unsupported, and a rejected, malformed or silent native call fails as mixnet. None of them reaches fetch.
- `__tests__/zns.recheckContact.unit.test.ts`: the name check before the review waits for a mixnet answer past 8 s.
- `__tests__/nameSelfCheck.unit.test.ts`, `__tests__/CheckName.unit.tsx`, `__tests__/contactZcashMe.unit.test.ts`, `__tests__/AddressBook.zcashMe.unit.tsx`: the mixnet message in Check my name and after Check now.
- `__tests__/znsRpc.unit.test.ts`: the `resolve` request, an address, a missing name, a non-200 status, an RPC error, a result without an address and a body that is not JSON.
- `__tests__/privateLookups.unit.test.ts`: the setting, a Zcash.me profile and a ZNS address over the mixnet, mixnet failures that stay out of the cache and never reach clearnet or the SDK, the SDK path with the setting off, and the arguments and failures of the native `mixnetHttpRequest` call.
- `__tests__/privateLookups.noFallback.unit.test.ts`: the default wiring with a native request that fails, hangs past 30 s or is missing, as on iOS. No ZNS or Zcash.me lookup reaches fetch or the ZNS SDK.
- `__tests__/privateLookups.ui.unit.tsx`, `__tests__/Settings.privateLookups.unit.tsx`: the "via Nym" tag, the mixnet caption on the review, the retry row in the recipient field, the Settings switch, and the switch hidden where the native module has no mixnet request.
- `__tests__/Settings.publicWifi.unit.tsx`: Public Wi-Fi mode turns private lookups on and the Zcash.me check off, puts the replaced values back, and hides where the mixnet is missing.
- `__tests__/requestCounter.unit.test.ts`, `__tests__/Settings.requests.unit.tsx`: the session request counts per service and over Nym, numbers only, in memory.
- `__tests__/Confirm.nymRecheck.unit.tsx`: Check again over Nym on the review, the same address, another address that holds the send button until the tick, and a mixnet failure.
- `__tests__/networkMap.unit.test.ts`, `__tests__/Settings.networkMap.unit.tsx`: the rows of Where each request goes against the endpoint constants, their Nym column against the code that sends each request, and no request when the list opens.

Names inside a request and warnings

- `__tests__/qrLabel.unit.test.ts`: which labels claim a ZNS name, and the verdict for a match, another address, nobody, an unreachable service and a look-alike.
- `__tests__/Send.typedName.unit.tsx`: the label rows on Send, the tick they need, no lookup before Check with private lookups off, and the contact hint for a pasted address with no lookup.
- `__tests__/znsRecheckDue.unit.test.ts`, `__tests__/AddressBook.recheck.unit.tsx`: the 30-day rule (29, 30 and 31 days), the day store, the reminder with and without a pin, and each outcome of Check again.
- `__tests__/whyNote.unit.tsx`: each warning carries its Why? link, and every catalog explains each one.

Names in History

- `__tests__/reverseZns.unit.test.ts`: a name shown when the forward lookup returns the paid address, a name dropped when it returns another one, the next name after a failed check, a look-alike name never resolved, no request for a transparent, Sapling or other-network address, an indexer that throws, both lookups over the mixnet with no `fetch` or SDK call, a mixnet failure with no clearnet retry, one lookup per address, two at a time, the cache per network, the reverse request and the parser.
- `__tests__/History.znsNames.unit.tsx`: the name in the History row and in the payment detail, the short address after a failed forward check, no request with the switch off, "via Nym" in the row and the detail, the Settings switch, its default and its label, and the switch hidden on regtest.
- `__tests__/History.znsNameStories.unit.tsx`: the History row stories.

Stored records

- `__tests__/zcashMeSent.unit.test.ts`, `__tests__/Send.znsCheck.unit.tsx` (records), `__tests__/ValueTransferDetail.zcashMe.unit.tsx`: the record per txid, the 200 cap, damaged stored values, the write after a sent payment, and the line in the payment detail.
- `__tests__/walletLocalData.unit.test.ts`: the pins and the send records leave with the wallet.

AQ1 fund memos

- `__tests__/aq1Memo.unit.test.ts`: 72 vectors from `core/memo.py`, the malformed and reply-to hints, and the direction of each entry.
- `__tests__/Confirm.aq1Hint.unit.tsx`: the review shows each AQ1 hint, shows none for a well-formed or plain memo, and keeps the send button enabled.
- `__tests__/History.aq1Row.unit.test.ts`, `__tests__/ValueTransferDetail.aq1.unit.tsx`: the entry in each direction, the row line, the tag in the payment detail, and the plain memo in the wrong direction.
- `__tests__/History.fundFilter.unit.tsx`, `__tests__/History.filters.unit.tsx`, `__tests__/Send.aq1Uri.unit.tsx`: the own donation tag, the Fund memos chip and the list it leaves, the URI line for a donation and a vote, and the line leaving after an edit.
- `__tests__/donorCodeSearch.unit.test.ts`: the 46 donor search vectors that the Android fork checks too (the receipt form, case, Unicode dashes, I, L and O, queries of 3, 4, 8 and 9 characters, words of nine letters), the receipt form of each AQ1 vector code, and the tag match.
- `__tests__/sharedVectorFiles.unit.test.ts`: the count and SHA-256 of both shared vector files, pinned to the same values as in the Android fork.
- `__tests__/History.donorSearch.unit.tsx`: the field under the Fund memos chip, the donations and votes it keeps, the check symbol line, and an empty field after Clear.
- `__tests__/sendSubject.donor.unit.test.ts`, `__tests__/Computing.donor.unit.tsx`: the donor code from the memo on chain, the vote that the reply-to address breaks, the code with its copy action after the send, and no code before it or after a failure.

Campaign totals

- `__tests__/campaignTotals.unit.test.ts`: a table of transfers with one and several memos per transfer (two campaigns, a vote, a spend or a plain memo first), each direction, failed transfers and transfers within the wallet, zatoshi sums, the order, five lines and the rest.
- `__tests__/CampaignTotals.unit.tsx`: the lines, "N more", privacy masking, the tap, the chip with Clear, and the chip label a screen reader reads in each of the six languages.
- `__tests__/History.campaignTotals.unit.tsx`: the block under the Fund memos chip, the list a tap leaves, the donor code query, and the reset after Clear.
- `__tests__/aq1BadgeOf.reuse.unit.test.ts`: one read of each transfer's fund tag across the keystrokes of a donor code, and a fresh tag for new memos.

Kazakh

- `__tests__/translations.keyParity.unit.test.ts`: every key in every catalog, the same placeholders and line breaks in each Kazakh text as in English, and Kazakh in the language picker of every catalog.
- `__tests__/Utils.unit.test.ts`: a month and a duration in Kazakh.
- `__tests__/swap/hopNote.unit.test.ts`: the Swap hop note with the provider in the place each language needs.

Accessibility

- `__tests__/Confirm.notesA11y.unit.tsx`, `__tests__/ValueTransferDetail.aq1.unit.tsx`, `__tests__/Computing.donor.unit.tsx`, `__tests__/CampaignTotals.unit.tsx`: the notes, the badge, the copy button and the campaign chip found by role and label.

Each privacy and security statement of this file, with its observer and its test, is in [docs/THREAT_MODEL.md](docs/THREAT_MODEL.md).

## Design notes

- The payment goes to the address the ZNS recheck returned. The other Zcash.me notes, the AQ1 hint and the leak note inform, and the send button keeps its state. The Zcash.me note of another address, the pin warning, the registration warning and the contact warning disable the send button until the user ticks the box.
- A Zcash.me username and a ZNS name are matched by exact text after normalization, and the check never guesses that two different spellings are the same person.
- The notes reuse the existing `Banner` and `Text` components.
- The review notes, the AQ1 hint and badge, the donor code copy button, Check now and the campaign chip carry accessibility roles and labels. A screen reader reads each Zcash.me and pin note as one summary or alert with its title and body.
- The comparison logic lives in `app/uris/` and knows nothing about display. Copy exists in `en`, `ru`, `es`, `pt`, `tr` and `kk`.
- Zingo also ships in Kazakh. `app/translations/kk.json` holds every key of the English catalog, and Settings → Language offers Қазақша. Dates and durations use the date-fns `kk` locale.

## Proving "I own this name" (design only, not built)

Check my name tells the owner where the two registries send payments. It does not let the owner prove to someone else that they control the address a name points to. This section records why the obvious approach fails and what would work. None of it is in the app.

**Why a shielded self-payment with a nonce does not prove it.** The idea: a verifier gives the owner a random nonce, the owner sends a shielded payment with the nonce in the memo to the name's address, and the verifier is shown the note. The note proves nothing about the sender. A shielded note carries no sender: the receiver's wallet decrypts the amount and the memo, and nothing in the note says which wallet built it. Anyone can send a note with that nonce to that address, so its arrival shows only that someone knew the nonce and the address. Showing the note to the verifier also needs the receiver's viewing key or a payment disclosure, and a screenshot of a wallet proves nothing at all.

**What would prove control, with its limits:**

- **The verifier sends, the holder reads it back.** The verifier sends a small shielded payment with a fresh random nonce in the memo to the name's address and asks the holder, through a channel they already trust, to read the nonce back. Only a holder of the address's incoming viewing key can read the memo, so a correct answer shows the person can read that address. Limits: it costs the verifier a payment and a fee, it waits for a block, it proves read access rather than spend authority (a leaked viewing key passes), and it says nothing about who controls the ZNS name itself.
- **A viewing-key disclosure.** The holder gives the verifier an incoming viewing key, and the verifier checks that it derives the name's address. Limits: it hands over every incoming payment of that address, past and future, which is far more than the question asked; it shows read access, not spend authority.
- **A signature from ZNS.** If the ZNS protocol let a name's holder sign a challenge with the key that registered or last updated the name, a verifier could check the signature against the chain. That ties the proof to the name, not only to the address. Limits: zcashname-sdk 0.12.0 checks signatures of the ZNS admin key over registrations and listings (`verifyRegistration`, `verifyListing`) but has no way for a name's holder to sign a verifier's challenge, so this needs a protocol change. A signature shows control of a key, not who the person is.

In every case the proof is about keys, not people: it cannot show that the person in front of the verifier is who they say they are, and it holds only at the moment it was made, since a name can be updated or re-registered later.

## Use of AI

The code, tests and this document were written with Claude Code (Anthropic) under the direction of the project's single author.
