# Threat model of the fork's additions

This file covers what the fork added to Zingo Mobile: the Zcash.me profile check on the review, the ZNS address pins and their warning, the look-alike rules in the recipient field, Check my name, the Zcash.me lines in the address book, private lookups over Nym, the ZNS names in History, and the AQ1 memo tags. The wallet, the transaction and lightwalletd traffic are upstream Zingo and sit outside this file.

Each row below is one privacy or security statement from [README.md section 3](../README.md#3-zcash-integration), [ZCASHME_PROFILE_CHECK.md](../ZCASHME_PROFILE_CHECK.md) or [docs/nym/README.md](nym/README.md). The observer column names who the statement protects against. The last column names the Jest test that checks it, as `file › test name`. Tests marked "new" were added with this file.

## Observers

| Observer | What it can do |
| --- | --- |
| ZNS indexer | Runs `light.zcash.me/zns-mainnet` or `/zns-testnet`. Sees each name the app resolves, each address it asks names for, and the IP address they came from. Can answer with any address or any list of names |
| Zcash.me server | Runs `zcash.me/api/lookup`. Sees each username asked and the IP address it came from. Can answer with any body, status or content type |
| Network observer | The ISP or Wi-Fi operator of the phone. Sees connections, DNS queries, timing and sizes |
| Nym exit | The exit node of the mixnet. Sees the destination host and port, and the timing and size of the TLS stream |
| Name squatter | Registers a name in ZNS or a username on Zcash.me that looks like or equals a name the user trusts, or repoints a name after the user paid it once |
| Recipient | The other side of a payment. For AQ1, the sender of a memo the wallet receives |
| Device storage | A person or app that reads the app's key-value store |

## Statements and tests

### What leaves the phone

| # | Statement | Observer | Test |
| --- | --- | --- | --- |
| 1 | The Zcash.me request carries the bare username in lower case and nothing else. | Zcash.me server | `__tests__/zcashMeProfile.unit.test.ts` › Tests that the lookup sends the bare lower-case username to zcash.me |
| 2 | No Zcash.me request carries the payment address, the amount or the memo. | Zcash.me server | `__tests__/SendConfirm.zcashMe.flow.unit.tsx` › Tests that no Zcash.me request carries the payment address, the amount or the memo when Send opens the review (new) |
| 3 | The ZNS indexer receives the bare name, without the `.zcash` or `.zec` suffix. | ZNS indexer | `__tests__/resolveZnsName.unit.test.ts` › strips the suffix before asking the indexer |
| 4 | Over the mixnet the ZNS request is the SDK's `resolve` call and carries the name alone. | ZNS indexer | `__tests__/znsRpc.unit.test.ts` › Tests that the request is a JSON-RPC resolve POST to the indexer of the network. |
| 5 | A name outside `^[A-Za-z0-9_-]{1,62}$` never reaches zcash.me. | Zcash.me server, name squatter | `__tests__/zcashMeProfile.unit.test.ts` › Tests that a name zcash.me cannot hold is never sent |
| 6 | A bare word that starts like an address never reaches either server, whatever its length. | ZNS indexer, Zcash.me server | `__tests__/Send.nameInput.unit.tsx` › Tests that no part of %s reaches ZNS or Zcash.me when it is typed in To one character at a time |
| 7 | The ZNS indexer gets one request, for the last name, after the field rests for 700 ms. | ZNS indexer | `__tests__/Send.nameInput.unit.tsx` › Tests that the indexer gets one request, for the last name, when the user types faster than one letter per 700 ms. No request leaves before the field rests for 700 ms. (new) |
| 8 | The Zcash.me request leaves 400 ms after the field settles on a name, and a name changed within 400 ms sends nothing. | Zcash.me server | `__tests__/Send.zcashMePrefetch.unit.tsx` › Tests that the Zcash.me lookup starts 400 ms after a typed name resolves, and › Tests that Zcash.me gets no request when the name changes within 400 ms |
| 9 | Zcash.me is asked on mainnet only. | Zcash.me server | `__tests__/Send.zcashMePrefetch.unit.tsx` › Tests that Zcash.me gets no request off mainnet |
| 10 | With Check names on Zcash.me off, the review, Check my name and the address book send nothing to zcash.me. | Zcash.me server | `__tests__/SendConfirm.zcashMe.flow.unit.tsx` › Tests that Zcash.me gets no request and the review shows no note when the user turned the check off. `__tests__/nameSelfCheck.unit.test.ts` › Tests that Zcash.me gets no request and reads as off when the user turned the check off. `__tests__/AddressBook.zcashMe.unit.tsx` › Tests that the switch off hides Check now and keeps a known outcome when Zcash.me checks are off |
| 11 | Opening the address book sends no request. | Zcash.me server | `__tests__/AddressBook.zcashMe.unit.tsx` › Tests that a contact with a ZNS name shows the outcome of its last payment and the book asks no one when it opens. `__tests__/contactZcashMe.unit.test.ts` › Tests that the cache answers only once a lookup has settled, and never starts one |
| 12 | One request serves the prefetch and the review, and a name asked again within ten minutes sends nothing. | Zcash.me server | `__tests__/SendConfirm.zcashMe.flow.unit.tsx` › Tests that the review reuses the answer of the prefetch when the lookup started before the press. `__tests__/zcashMeProfile.unit.test.ts` › Tests that one request serves every lookup of a name within ten minutes. The names differ in case and spaces, and two lookups overlap. |
| 13 | The Zcash.me cache lives in memory and is never written to disk. | Device storage | Not covered by tests. The cache is a module-level `Map` in `app/uris/zcashMeProfile.ts` |
| 14 | The profile image URL is dropped, and the app makes no request to a third host. | Zcash.me server, network observer | `__tests__/zcashMeProfile.unit.test.ts` › Tests that a 200 answer becomes a profile with the verified flag and the links |

### Answers the app accepts

| # | Statement | Observer | Test |
| --- | --- | --- | --- |
| 15 | Only a `200` answer with an `application/json` body of at most 64 KB counts. | Zcash.me server | `__tests__/zcashMeProfile.unit.test.ts` › Tests that an answer with another content type reads as no answer. HTML, plain text and a missing header are all refused., and › Tests that a body over 64 KB reads as no answer, by its length and by its declared length |
| 16 | Control and bidi characters leave every shown field, and a profile cannot reorder the text of the review. | Zcash.me server | `__tests__/zcashMeProfile.unit.test.ts` › Tests that bidi overrides, isolates and control characters leave every shown field. A display name that reverses the text of the review loses its override. |
| 17 | The review shows the username Zingo asked for, whatever the answer says, and a display name cut to 64 characters. | Zcash.me server, name squatter | `__tests__/zcashMeProfile.unit.test.ts` › Tests that the display name is cut to 64 characters and the username is the name that was asked |
| 18 | Only a literal `true` marks an address as verified. | Zcash.me server | `__tests__/zcashMeProfile.unit.test.ts` › Tests that the verified flag is set only by a literal true |
| 19 | At most four `https://` links are kept. | Zcash.me server | `__tests__/zcashMeProfile.unit.test.ts` › Tests that links other than https ones with a platform are dropped and at most four are kept |
| 20 | A link shows as platform and label text, with no URL and nothing to tap. | Zcash.me server | `__tests__/Confirm.zcashMe.unit.tsx` › Tests that a profile link shows as platform and label text with no URL and no link role when the review shows the note (new) |
| 21 | The ZNS cache keeps each network apart, and a mainnet answer never serves a testnet lookup. | ZNS indexer | `__tests__/resolveZnsName.unit.test.ts` › Tests that a name found on mainnet is asked again on testnet when the wallet changes network. Each network answers with its own address. (new) |
| 22 | The name check right before the review skips the ZNS cache. | Name squatter | `__tests__/resolveZnsName.unit.test.ts` › Tests that the indexer is asked again when the lookup is fresh |

### Names that look alike or change

| # | Statement | Observer | Test |
| --- | --- | --- | --- |
| 23 | A name with a letter from another alphabet shows "Letters from another alphabet" and reaches no registry. | Name squatter | `__tests__/Send.nameInput.unit.tsx` › Tests that %j shows the other-alphabet row and asks no registry when it holds a look-alike letter |
| 24 | A bare name that copies a saved name with a Cyrillic letter gets the same row, and the saved entry is not offered for it. | Name squatter | `__tests__/Send.nameInput.unit.tsx` › Tests that a bare name copying a saved name with a Cyrillic letter shows the other-alphabet row when it is typed in To. The saved entry is not offered and no registry is asked. (new) |
| 25 | A Kelvin sign or a dotted capital I fails the ASCII rule before lower-casing can turn it into a Latin letter. | Name squatter | `__tests__/zcashMeProfile.unit.test.ts` › Tests that a name with a character outside ASCII is rejected. The Cyrillic a, the Kelvin sign and the dotted capital I look like ASCII letters or become them in lower case. |
| 26 | A Zcash.me profile with another address than the ZNS one shows a warning, and the payment goes to the ZNS address. | Name squatter | `__tests__/SendConfirm.zcashMe.flow.unit.tsx` › Tests that the review warns when the profile holds another address. The payment keeps the ZNS address |
| 27 | The review shows the profile of the recipient it opens for, and an answer for an earlier name never reaches it. | Name squatter | `__tests__/SendConfirm.zcashMe.flow.unit.tsx` › Tests that the review shows the profile of the new recipient when the user changes it after the prefetch. The answer for the first name never reaches the review. (new). `__tests__/CheckName.unit.tsx` › Tests that the answer for an earlier name never shows when the name changes during the check. The button leaves the busy state. |
| 28 | A recipient change during the name check opens no review. | Name squatter | `__tests__/Send.znsCheck.unit.tsx` › Tests that the review never opens and the button leaves the checking state when the recipient changes during the name check |
| 29 | A name that ZNS now points to another address than at the last payment shows the pin warning on the review. | Name squatter | `__tests__/Send.znsCheck.unit.tsx` › Tests that the review gets a changed pin when the name pointed to another address at the last payment. `__tests__/Confirm.znsPin.unit.tsx` › Tests that the review warns when the name pointed to another address at the last payment |
| 30 | A pin is a 32-hex-digit SHA-256 prefix of the address, kept per wallet. | Device storage | `__tests__/znsPinStore.unit.test.ts` › Tests that a pin is kept under the open wallet as a fingerprint of the address, and › Tests that each wallet reads only its own pins |
| 31 | The pins and the Zcash.me send records leave with the wallet. | Device storage | `__tests__/walletLocalData.unit.test.ts` › Tests that forgetting a wallet clears its ZNS pins and keeps the pins of another wallet, and › Tests that forgetting a wallet clears its Zcash.me send records and keeps those of another wallet |
| 32 | A send record keeps the outcome and the username, with no address, for the newest 200 payments. | Device storage | `__tests__/zcashMeSent.unit.test.ts` › Tests that a payment keeps the outcome and the username of its Zcash.me check, and › Tests that the store keeps the newest 200 records |
| 33 | Check my name compares each registry's address with every address of this wallet. | Name squatter | `__tests__/nameSelfCheck.unit.test.ts` › Tests that ZNS reads as elsewhere when the name points to an address of another wallet |
| 34 | Check my name sends nothing for a name outside the safe rule. | ZNS indexer, Zcash.me server | `__tests__/nameSelfCheck.unit.test.ts` › Tests that a name outside the safe rule asks no registry and reads as invalid |
| 60 | A Latin name that reads like a name in the address book or a paid ZNS name (`a1ice`, `paypa1`, `rnaria`, `b0b`) shows "Looks like" with the known name and reaches no registry. The check folds `rn` to `m`, `vv` to `w`, `0` to `o`, and `1` and `i` to `l`. | Name squatter | `__tests__/Send.nameInput.unit.tsx` › Tests that %j shows the look-alike row for %j and asks no registry when it reads like a known name (new). `__tests__/confusable.unit.test.ts` › Tests that %j reads like %j when the user knows the second name (new) |
| 61 | A name the user knows, and a name with no known twin, are looked up as before. | Name squatter | `__tests__/Send.nameInput.unit.tsx` › Tests that %j is looked up when no known name reads like it. A saved name and a name with no known twin pass. (new). `__tests__/confusable.unit.test.ts` › Tests that %j reads as distinct when the known names are %j. A name the user knows and a name with no known twin pass. (new) |
| 62 | The look-alike check runs on the device and sends nothing. | Network observer | `__tests__/confusable.unit.test.ts` › Tests that the check makes no network request when it compares names (new) |
| 63 | A payment to a name that ZNS now points to another address waits until the user ticks "I checked the new address with the recipient". | Name squatter | `__tests__/Confirm.znsPin.unit.tsx` › Tests that the send button is disabled when the pin warning shows and the user has not ticked the acknowledgement (new), and › Tests that the payment leaves when the user ticks the acknowledgement and presses send. A second tick clears it and disables the button again. (new). `__tests__/SendConfirm.znsPin.flow.unit.tsx` › Tests that nothing is sent and the pin keeps the old address when the user presses send without the acknowledgement (new) |
| 64 | After the tick the payment leaves and the name is pinned to the new address. | Name squatter | `__tests__/SendConfirm.znsPin.flow.unit.tsx` › Tests that the payment leaves and the name is pinned to the new address when the user acknowledges the changed pin on the review (new) |
| 65 | A screen reader reads the tick box as a checkbox with its words and its state. | Name squatter | `__tests__/Confirm.notesA11y.unit.tsx` › Tests that a screen reader reads the pin acknowledgement as a checkbox with its words and state when the pin warning shows (new) |

### Private lookups over Nym

| # | Statement | Observer | Test |
| --- | --- | --- | --- |
| 35 | Private lookups are off until the user turns them on. | Network observer | `__tests__/Settings.privateLookups.unit.tsx` › Tests that turning private lookups on and saving writes the setting on. The switch starts off. |
| 36 | With private lookups on, both lookups go to the native mixnet request and never to `fetch` or the ZNS SDK. | Network observer, ZNS indexer, Zcash.me server | `__tests__/lookupRoute.unit.test.ts` › Tests that a private lookup goes to the native mixnet request with the route deadline and never to fetch. `__tests__/privateLookups.unit.test.ts` › Tests that a name resolves over the mixnet without the SDK when private lookups are on. |
| 37 | A lookup the mixnet cannot carry fails and is never sent over clearnet. | Network observer, ZNS indexer, Zcash.me server | `__tests__/privateLookups.noFallback.unit.test.ts` › Tests that no request reaches fetch or the ZNS SDK when the mixnet request fails. A second lookup asks the mixnet again. (new). `__tests__/lookupTransport.unit.test.ts` › Tests that a private lookup that fails on the mixnet comes back as mixnet and never reaches the clearnet transport. |
| 38 | A mixnet request that never settles ends at the 30 s deadline, and nothing goes out in the open. | Network observer | `__tests__/privateLookups.noFallback.unit.test.ts` › Tests that no request reaches fetch or the ZNS SDK when the mixnet request never settles. Both lookups end as mixnet at the 30 s deadline. (new) |
| 39 | A clearnet transport wired into the mixnet slot, or an answer that reports the clearnet route, counts as a failure. | Network observer | `__tests__/lookupTransport.unit.test.ts` › Tests that a private lookup fails when a clearnet transport sits in the mixnet slot. The wiring mistake must not leak the request., and › Tests that an answer reporting another route reads as a mixnet failure when the lookup is private. |
| 40 | A mixnet failure is never cached, and the next attempt asks the mixnet again. | Network observer | `__tests__/privateLookups.unit.test.ts` › Tests that a mixnet failure reads as mixnet, stays out of the cache and never reaches clearnet. `__tests__/privateLookups.noFallback.unit.test.ts` (ZNS, see row 37) |
| 41 | Where the app has no mixnet request (iOS), Settings hides the switch, and a setting already on fails closed. | Network observer | `__tests__/Settings.privateLookups.unit.tsx` › Tests that the private lookups switch is hidden when the app cannot send a lookup over the mixnet. The iOS module has no mixnet request. `__tests__/privateLookups.noFallback.unit.test.ts` › Tests that both lookups fail with the mixnet message and reach no server in the open when the app has no mixnet request, as on iOS (new) |
| 42 | Send, the review, Check my name and Check now name the mixnet when it failed. | Network observer | `__tests__/privateLookups.ui.unit.tsx` › Tests that a press on the mixnet row asks for a retry when the private lookup failed., and › Tests that the note names the mixnet when the private lookup failed there. `__tests__/CheckName.unit.tsx` › Tests that each registry the mixnet could not reach shows the mixnet message of the Send review, not a plain no-answer. `__tests__/AddressBook.zcashMe.unit.tsx` › Tests that a Check now the mixnet could not carry shows the mixnet message of the Send review when private lookups are on |
| 43 | The "via Nym" tag marks only an answer that came over the mixnet. | Network observer | `__tests__/privateLookups.unit.test.ts` › Tests that a profile fetched over the mixnet is marked via Nym when private lookups are on. `__tests__/privateLookups.ui.unit.tsx` › Tests that the note has no via Nym tag when the profile came over clearnet. |
| 44 | The ZNS indexer and zcash.me see a Nym exit address in place of the phone's. | ZNS indexer, Zcash.me server | Not covered by tests. Two runs of the lookup code with Nym's `mixFetch` from a Mac: [nym/RUN-2026-12-19.md](nym/RUN-2026-12-19.md) |
| 45 | The phone makes no DNS query for either server, because OkHttp hands the hostname to the SOCKS5 proxy. | Network observer | Not covered by tests. A desktop JVM run through a local SOCKS5 relay logged `atyp=domain` ([nym/README.md](nym/README.md#what-ran-where)) |
| 46 | `mixnetHttpRequest` sends the request through the zingolib Nym proxy on Android. | Network observer | Not covered by tests. Ran once on an Android 14 emulator: [RUN-ANDROID-2026-12-19.md](nym/RUN-ANDROID-2026-12-19.md) |

### AQ1 memos

| # | Statement | Observer | Test |
| --- | --- | --- | --- |
| 47 | A received memo whose slug or donor code holds a look-alike letter, a bidi override or a zero-width space gets no History tag. | Recipient (the memo's sender) | `__tests__/aq1Memo.unit.test.ts` › Tests that a received memo gets no badge when its slug or donor code holds a look-alike letter, a bidi override or a zero-width space. A sender cannot put a spoofed campaign into History. (new) |
| 48 | A donation or a vote counts only when it arrives, and a spend or an anchor only when it leaves. | Recipient | `__tests__/aq1Memo.unit.test.ts` › Tests that an entry in the wrong direction gets no badge. The fund counts donations and votes only when they arrive, spends and anchors only when they leave. |
| 49 | The AQ1 hint on the review informs, and the send button keeps its state. | Recipient | `__tests__/Confirm.aq1Hint.unit.tsx` › Tests that the send button stays enabled when the AQ1 hint shows |
| 50 | The AQ1 parser runs on the device and sends nothing. | Network observer | Not covered by tests. `app/utils/aq1Memo.ts` imports no network module |

### Names in History

| # | Statement | Observer | Test |
| --- | --- | --- | --- |
| 51 | Show names in history is off until the user turns it on, and with it off no reverse lookup leaves the phone. | ZNS indexer | `__tests__/History.znsNames.unit.tsx` › Tests that turning History names on and saving writes the setting on. The switch starts off., and › Tests that no lookup leaves the device when the History names setting is off |
| 52 | A reverse lookup carries a unified address of the wallet's network, and a transparent, Sapling or other-network address never leaves. | ZNS indexer | `__tests__/reverseZns.unit.test.ts` › Tests that no request leaves when the address is transparent, Sapling or from another network. ZNS registrations hold unified addresses only. |
| 53 | A name from the reverse lookup shows only when its forward lookup returns the History address. | ZNS indexer | `__tests__/reverseZns.unit.test.ts` › Tests that a name is dropped when its forward lookup returns another address. A malicious indexer maps the paid address to a name it does not hold. `__tests__/History.znsNames.unit.tsx` › Tests that the row keeps the short address when the forward lookup returns another address |
| 54 | A reverse name outside a to z and 0 to 9 gets no forward lookup and never shows. | ZNS indexer, name squatter | `__tests__/reverseZns.unit.test.ts` › Tests that the next name shows when the first one fails the forward check. Names outside a-z and 0-9 get no forward lookup. |
| 55 | With private lookups on, the reverse lookup and its forward check go to the mixnet and never to `fetch` or the ZNS SDK. | Network observer, ZNS indexer | `__tests__/reverseZns.unit.test.ts` › Tests that both lookups travel the mixnet and the name carries via Nym when private lookups are on. Neither fetch nor the SDK sees a request. |
| 56 | A reverse lookup the mixnet cannot carry fails and is never sent over clearnet. | Network observer, ZNS indexer | `__tests__/reverseZns.unit.test.ts` › Tests that the lookup fails as mixnet with no clearnet retry when the mixnet fails. |
| 57 | One address shown in many rows makes one reverse lookup, at most two run at once, and the cache keeps each network apart. | ZNS indexer | `__tests__/reverseZns.unit.test.ts` › Tests that one address asked by many rows makes one reverse lookup and every row reads the cached name., › Tests that at most two lookups run at once when many addresses wait., and › Tests that the cache keeps names apart by network. A mainnet answer is never read on testnet. |
| 58 | The "via Nym" mark on a History name means both of its lookups came over the mixnet. | Network observer | `__tests__/History.znsNames.unit.tsx` › Tests that the row and the detail carry via Nym when both lookups came over the mixnet. `__tests__/reverseZns.unit.test.ts` › Tests that a name shows when its forward lookup returns the paid address. The SDK asks for at most five names. |
| 59 | History names live in memory, and a change of either switch forgets them. | Device storage | Not covered by tests. The cache is a module-level `Map` in `app/uris/reverseZns.ts`, and `LoadedApp` calls `clearHistoryNames` in both setters |

65 statements, 59 of them checked by a Jest test. Rows 13, 44, 45, 46, 50 and 59 are not covered by tests. Rows 60 to 65 sit at the end of the table of look-alike and changed names to keep the older row numbers.

## What is not protected

- With private lookups off, zcash.me sees each username asked together with the phone's IP address, over clearnet. The ZNS indexer sees each name the same way. Upstream Zingo already sent ZNS lookups this way.
- With private lookups on, both servers still see the name. The mixnet hides the IP address. The [`zns-private-lookup`](https://github.com/waynescript1-ctrl/zingo-zns-profile/blob/zns-private-lookup/ZNS_PRIVATE_LOOKUP.md) branch removes the name from the ZNS request. That branch has its own tests and sits outside this file.
- The Nym entry gateway sees the phone's IP address. The Nym exit sees the host, the port, and the timing and size of each TLS stream.
- The native Nym path (`mixnetHttpRequest` through the zingolib proxy shim) ran once on an Android emulator and never on a physical device. Rows 44 and 45 rest on the Mac runs and the desktop JVM run.
- iOS has no Nym transport. A user on iOS has clearnet lookups or no lookups.
- The Zcash.me warning informs, and the send button keeps its state. The pin warning holds the payment until the user ticks the box, and a user who ticks it pays the repointed name. "Forget this name's saved address" removes the pin and the box with it. The first payment to a name has no pin to compare with.
- The address book warning ("… points to a new address") keeps its own button, "Send to the new address", with no tick box.
- The Latin look-alike check compares a typed name with the names on this phone only. A first payment to `a1ice`, with no `alice` in the address book or the pins, passes. A name with an extra character (`alice2`, `alicee`) or a swap outside the folded groups (`5` for `s`) passes too.
- A user who means a name that reads like a known one, such as `rnaria` with `maria` saved, pays it by address. The field looks the name up only after the known entry is renamed or removed.
- The ZNS indexer decides the address of a name. A compromised indexer can answer with its own address, and Zcash.me then shows another address or nothing. Zingo pays the ZNS answer.
- Zcash.me decides the verified flag. Zingo shows what the server says.
- A timing observer on the phone's network can link a burst of mixnet traffic to typing on Send.
- With Show names in history on, the ZNS indexer receives the unified addresses the wallet paid. Over the mixnet it cannot tie them to the phone's IP address, and it can still link requests that arrive close together as one wallet's list.
- The forward check of a History name asks the same indexer. An indexer that lies the same way in both directions passes it, as it would pass a payment typed in Send.
- Lookups of a ZNS name typed in Send start before the user decides to pay. The 700 ms and 400 ms pauses limit them to names the user stopped on.
