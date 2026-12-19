# Zingo: Zcash.me profile check before you pay

> **What is hidden:** the amount, the memo and whether you paid never reach the name servers. With Private lookups (Nym) on, they also do not see your IP address.\
> **What anyone can check:** where ZNS says a name points, what the Zcash.me profile with the same name says about that address, and whether the name moved to another address since your last payment.\
> **Why both:** [docs/ACCOUNTABLE_PRIVACY.md](docs/ACCOUNTABLE_PRIVACY.md).

![The path of one donation in five steps; step 3 is Zingo × ZNS](docs/path-of-money.svg)

Step 3 of the path of one donation; the other steps are separate submissions. The picture is copied from the Ashyq Qor repository (`docs/path-of-money.svg` at `1c78994`, MIT) and holds no addresses.

## Try it in 2 minutes

1. Download `zingo-zns-profile-arm64.apk` from the pre-release [build-weekend-2026-rc2](https://github.com/waynescript1-ctrl/zingo-zns-profile/releases/tag/build-weekend-2026-rc2) (arm64, Android 9+, Zcash mainnet). Check it with `shasum -a 256`: `f9a0e803a4732ed3553d3197cd5c4d6cc6e190bebb1f5d8d47284339c05c9e00`.
2. Install it with `adb install zingo-zns-profile-arm64.apk` or open the file on the phone.
3. Create a new wallet. No funds are needed.
4. Open Send and type `aaron.zec`. After a short pause the row shows the address the name points to.
5. Type `аaron.zec` with a Cyrillic `а`. The row says "Letters from another alphabet" and nothing is looked up.
6. Settings → Privacy & Security → Private lookups (Nym) on, then type the name again. The row adds "via Nym". The first lookup can take about 40 s.

The APK was built from `768063e`. Address words, Request with my name and Copy check report came later and need a build from source (section 4) or the Storybook (section 6).

## What is proven, what is not

Proven:

- A typed ZNS name resolved to its address on Send in an Android 14 emulator, over clearnet and over Nym (commit `803cf92`, 19 Dec 2026): [docs/nym/RUN-ANDROID-2026-12-19.md](docs/nym/RUN-ANDROID-2026-12-19.md).
- A name with a letter from another alphabet shows "Letters from another alphabet" and asks no registry: `__tests__/Send.nameInput.unit.tsx`.
- A Zcash.me profile that holds another address than ZNS shows a warning, and the payment keeps the ZNS address: `__tests__/SendConfirm.zcashMe.flow.unit.tsx`.
- A name that now points to another address than at the last payment shows the pin warning on the review: `__tests__/Send.znsCheck.unit.tsx`, `__tests__/Confirm.znsPin.unit.tsx`.
- No Zcash.me request carries the payment address, the amount or the memo: `__tests__/SendConfirm.zcashMe.flow.unit.tsx`.
- A scanned, pasted or linked payment request gets the same label check and AQ1 line, and a scan sends no name lookup before the user asks: `__tests__/Send.scanEntry.unit.tsx`.
- A release build of `4a9245e` on an Android emulator with a testnet wallet opened the Ashyq Qor fund's donation link (path step 3): a shielded unified address, 0.002 TAZ, the line "Donation to auyl-mektep · donor code 115X5DVS", and "Check by voice" words on the review. The payment was cancelled there: [docs/RUN-TESTNET-2026-12-19.md](docs/RUN-TESTNET-2026-12-19.md).
- The same build paid a shop invoice from the Unstoppable cashier through Review and Confirm over Nym. The first try failed with "no TAZ left your wallet" and History listed it as Failed. The second was confirmed in 3 blocks (tx `7001c619…b959cde7`), and the cashier marked the order Paid.
- Every statement in [docs/THREAT_MODEL.md](docs/THREAT_MODEL.md) names the test behind it, or says that none covers it.

Not proven:

- Nothing ran on a physical phone, and iOS was not built.
- The name warnings on the review (the pin, the Zcash.me note, the request label row) were never reached on a device: the testnet payments went to links without a ZNS name.
- The clipboard swap check, contact look-alikes, the sent name line and the other features after `768063e`, except the address words, are shown by Jest tests and Storybook only.
- The invoice wording of `3718f94` was not run on a device.
- The Nym lookup time (about 40 s for the first lookup) was measured once, on one emulator run.
- The Ashyq Qor fund's own donation request is a testnet one. A mainnet Zingo refuses it as "Was not a valid Zcash address" and fills nothing (`__tests__/Send.scanEntry.unit.tsx`); the fund has no ZNS name. A testnet Zingo opened it on the emulator.

## How to verify our claims

Five commands. The first needs the APK from [Try it in 2 minutes](#try-it-in-2-minutes); the others run in a clone of this repository after `yarn install`, and the script makes its own fresh clone.

```
shasum -a 256 zingo-zns-profile-arm64.apk   # f9a0e803a4732ed3553d3197cd5c4d6cc6e190bebb1f5d8d47284339c05c9e00
bash scripts/verify-from-clone.sh           # fresh clone: tsc, eslint and the whole Jest suite, logs kept
npx jest __tests__/Send.nameInput.unit.tsx __tests__/SendConfirm.zcashMe.flow.unit.tsx   # look-alike names; what Zcash.me receives
npx jest __tests__/Send.scanEntry.unit.tsx __tests__/Send.znsCheck.unit.tsx __tests__/Confirm.znsPin.unit.tsx   # scan, paste, link; moved-name warning
FUZZ_SEED=12345 npx jest __tests__/nameParsers.fuzz.unit.test.ts __tests__/Send.adversarial.unit.tsx __tests__/adversarial.round2.unit.test.ts   # random and hostile input
```

`verify-from-clone.sh` takes an optional repository URL and branch, and needs git, Node (see `.nvmrc`) and Yarn 1. It builds no app and starts no emulator. `FUZZ_SEED` adds a run with that seed to the fixed ones; any whole number works.

A fork of [zingolabs/zingo-mobile](https://github.com/zingolabs/zingo-mobile) for Zcash Build Weekend ([buildz.cash](https://buildz.cash)), challenge "Integrating Zcash Names into Zingo". The README of the original app is kept in [docs/UPSTREAM_README.md](docs/UPSTREAM_README.md).

## 1. Team

| Name | Role |
| --- | --- |
| Begzat Amangeldi (Wayne) | Developer. Solo entry |

Commits signed "Wayne (laptop)" come from the same author's second computer.

## 2. Project Description

**Before you pay a ZNS name, Zingo shows the Zcash.me profile with the same name: who it is, their links, and whether Zcash.me verified the address you are about to pay.**

Zingo already pays Zcash Name Service names such as `alice.zcash` or `alice.zec`: it resolves the name to an address. Right before the review screen it resolves the name of a saved contact again. A typed name keeps the answer of the lookup the user picked it from, at most 5 minutes old. A name is not a person, though. Zcash.me is a second registry of usernames, each with an address, links and a verification flag, and one name can belong to two different people across the two registries. Both registries are served from `zcash.me` hosts (the ZNS indexer at `light.zcash.me`), and the fork treats them as one operator: the profile check catches a mix-up between two people, and it is no second opinion against that operator. Private lookups over Nym keep the phone's IP address from it.

On mainnet, this fork asks Zcash.me for the profile with the same username and puts one note on the review screen:

| Situation | What the review shows |
| --- | --- |
| The profile holds the payment address and Zcash.me verified it | "Zcash.me: Alice (@alice) verified this address", with up to four profile links (platform and handle, as text) |
| The profile holds the payment address, not verified | The profile lists this address, and Zcash.me has no verification for it yet |
| The profile holds another address | A warning: ZNS and Zcash.me are two registries and the name may belong to two people. The payment goes to the ZNS address |
| Zcash.me did not answer in time (5 s, 30 s over the Nym mixnet) | A muted caption |
| No Zcash.me profile with that name | Nothing |

The payment always goes to the address the ZNS lookup returned. The Zcash.me notes inform, and the send button keeps its state. The pin, registration and contact warnings hold it until the user ticks the box.

Protections around the check:

- **Lookalike letters.** A name typed with a letter from another alphabet, such as a Cyrillic `а` in `аlice.zec`, shows a "Letters from another alphabet" row under the recipient field and reaches no registry.
- **Latin look-alikes of known names.** A name that reads like a name in the address book or a name the wallet paid before, such as `rnaria` with `maria` saved, `a1ice` after a payment to `alice`, or `paypa1`, shows "Looks like maria" under the field and reaches no registry. The check folds `rn`, `vv`, `0`, `1` and `i` into `m`, `w`, `o`, `l` and `l` and runs on the phone.
- **Name → address pin.** After each completed payment to a name, Zingo keeps a fingerprint of the address paid (the first 32 hex digits of its SHA-256). If ZNS later gives another address for that name, the review shows "alice.zcash pointed to a different address when you last paid it", with "Forget this name's saved address" under it. The send button is disabled until the user ticks "I checked the new address with the recipient". Forget removes the pin and keeps the tick box on that review. A saved contact whose name now points to a new address gets the same tick box.
- **Name registered again.** The pin also keeps the registration of the name: the txid and height of the indexer event that gave the name to its holder. When ZNS later names another registration (the name expired and someone registered it, or it changed hands), the review shows "This name was registered again since your last payment", at the same address too, and the send button waits for the tick. A pin written before this change shows no such warning and takes the registration at the next payment.
- **A name that pays in public.** A found name whose ZNS address is transparent says "payments are public on the chain" on its Send row, and the review repeats it for that name. The send button keeps its state.
- **Age of a cached answer.** ZNS answers are cached for 5 minutes and Zcash.me answers for 10. A name or profile answer that came from the cache shows "checked 3 min ago" on the Send row and the review. An answer under a minute old shows no age.
- **Name service down.** When the ZNS indexer does not answer, or the mixnet cannot carry the lookup, the Send row says the name service could not be reached and that paying by name is not possible now, and to paste the address instead. With Private lookups (Nym) on, nothing is retried over clearnet.
- **Name registered in the last day.** When ZNS places the registration of a name less than 1152 blocks (about one day) below the server's chain tip, the found name on Send says "registered in the last day" and the review shows a caution. The send button keeps its state. A fresh name that also reads like a saved or paid name waits for the tick. The check reads the registration height the indexer already returned and sends no request.
- **The name inside a QR code.** When the label of a scanned or pasted `zcash:` request, or of a `zcash:` link opened from another app, is a ZNS name such as `alice.zec`, Send compares it with ZNS. The same address shows a quiet "matches ZNS" row. Another address, a name nobody holds, a label with letters from another alphabet, or a name service that cannot be reached shows a warning and holds Review until the tick. With Private lookups (Nym) on the check runs over the mixnet at once; with it off the label stays on the phone until the user presses Check.
- **Check again over Nym.** When a name came over clearnet and the phone can send lookups over the mixnet, the review offers one tap to resolve it again over Nym. The recipient never changes; another address over Nym holds the send button until the tick.
- **Whose address this is.** A pasted address that belongs to a contact saved from a name shows "This is the address of Maria (maria.zec)". It is read from the address book and sends no request.
- **Why?** Each warning about a name or a request label has a Why? link that opens, in place, what the attack looks like and what to do. Each warning has its own text and its own tick: a request label row says the sender wrote the label and asks you to check with the recipient that the address is theirs.
- **Offline.** With no network a typed name shows "No connection: only your contacts are searched" and lists matching saved contacts. Nothing is looked up, and nothing waits to be sent when the network returns.
- **Names in memos.** The transaction detail notes that a ZNS name mentioned in a memo was not checked: memos are free text. A mentioned name with hidden characters or letters from another alphabet is flagged, with each hidden character shown as its code point. Nothing is looked up.
- **Only checked recipients** (Settings, off by default, kept per wallet). When on, Review opens only for a saved contact, a name ZNS answered in this session, or a payment request whose name matched; any other address waits, with Save as contact on the row.
- **Copied, then pasted.** For a minute after Zingo copies an address it keeps only that address's SHA-256 in memory. A paste on Send that puts a different address in To shows a red row, since some phone malware swaps copied addresses, and Review waits for the tick.
- **Receivers.** A unified address says "Arrives shielded (Ironwood)", or, when it has only a transparent receiver, that the amount and both addresses are public.
- **Look-alikes of your contacts.** A typed name or a payment request label drawn like a saved or paid name (aar0n, a Cyrillic а, hidden characters) says which contact it looks like and that it is a different name. Nothing is looked up.
- **Sent to a name.** A payment sent to a ZNS name keeps, on the phone and per wallet, only the bare name, how it was checked (Nym, direct or not at all) and the time. The transaction detail shows "Sent to aaron.zcash (checked via Nym at send time)". No address is stored; the records leave with the wallet.
- **What was checked.** When a name or a request label was involved, the review shows one table: the name, where it came from (typed, saved contact, payment request), whether it was looked up over Nym or directly, how old the answer is, and the saved address of an earlier payment or the label check. It reads what Send already had and sends nothing. Copy check report under the table copies its rows and the app version as plain text for support, without the address or the memo.
- **What this payment shows.** One note on the review lists, only when they apply: a transparent recipient (amount and address public on the chain), a memo Send left out because a transparent address carries none, a name looked up over clearnet (the ZNS indexer saw the name and the IP address), and a Zcash.me profile fetched over clearnet.
- **Check my name** on Receive: the owner of a name sees where ZNS and Zcash.me send payments for it, and whether that is this wallet. When ZNS points to this wallet, a card lists the name, "ZNS → this wallet: yes", the Zcash.me answer and the block height, and Share result hands that text to the phone's share sheet. A QR code on the card holds the same text. The card and its QR code hold no address and no balance. The wallet wrote it, and a reader checks it by resolving the name.
- **Request with my name:** after Check my name finds the ZNS name on the shown address, Receive offers a `zcash:` request with the name as its label, for the payer's label check. Details in [ZCASHME_PROFILE_CHECK.md](ZCASHME_PROFILE_CHECK.md#check-my-name).
- **Address words:** Receive, an open contact row and the review show four words from the SHA-256 of the address, to read over the phone. They are 32 bits, a voice check against mistakes and casual swaps. Details in [ZCASHME_PROFILE_CHECK.md](ZCASHME_PROFILE_CHECK.md#address-words) and row 116 of [docs/THREAT_MODEL.md](docs/THREAT_MODEL.md).
- **Address book:** each contact with a ZNS name shows the last known Zcash.me outcome. Opening the book sends no request. Check now asks again.
- **Switch:** Settings → Privacy & Security → Check names on Zcash.me (mainnet). It is off for a new wallet, and a wallet that saved it on keeps it on. With it off, the review offers a one-time "Check @alice on Zcash.me" button.
- **Where each request goes:** Settings → Privacy & Security lists every outside destination of the app: the wallet server, the Nym mixnet, the ZNS indexer, Zcash.me, the price sources, the server list, the swap providers and the block explorers. Each row gives its hosts, when the app contacts it, what it learns and whether it goes over Nym. The rows come from the same constants the requests use ([`app/uris/networkMap.ts`](app/uris/networkMap.ts)), and opening the list sends nothing.
- **Check a contact's name again:** a contact whose pinned ZNS name was not paid or checked in the last 30 days shows "has not been checked in the last 30 days" with Check again in the address book. Nothing is sent until the user presses it. A name that still points to the address paid records the day; another address, a new registration or a name nobody holds shows a warning.
- **Public Wi-Fi mode:** Settings → Privacy & Security, mainnet, where the phone can send lookups over the mixnet. One switch turns Private lookups (Nym) on and Check names on Zcash.me off, and says which two it changed. Turning it off puts back the two values it replaced.
- **Requests this session:** Settings → Privacy & Security shows how many requests went to the ZNS indexer and to zcash.me since the app started, and how many of them over Nym. The counts are numbers in memory, never names, and start at zero on each launch.
- **Private lookups (Nym):** Settings → Privacy & Security → Private lookups (Nym), off by default, mainnet. With it on, the ZNS `resolve` POST and the Zcash.me GET travel the Nym mixnet, and the two servers see a Nym exit address in place of the phone's. A lookup the mixnet cannot carry fails and is never retried over clearnet. The Send row says the name service could not be reached through the mixnet, that nothing went out over the open internet, and to retry or paste the address. The review, Check my name and the address book's Check now say "Couldn't reach the mixnet for alice". The switch appears where the app can send a lookup over the mixnet (Android), and remains visible while the setting is on. A profile that came over the mixnet carries a "via Nym" tag. This adds POST support next to zingolib's GET-only `mixnetFetch`, the first idea of the challenge. Details and the trust model: [docs/nym/README.md](docs/nym/README.md). Two runs of the lookup code over the real mixnet: [docs/nym/RUN-2026-12-19.md](docs/nym/RUN-2026-12-19.md).
- **Names in History:** Settings → Privacy & Security → Show names in history, off by default, mainnet and testnet. A sent payment to a unified address that is not a contact shows the ZNS name of that address, such as `alice.zcash`, in its History row and its payment detail. Zingo asks the indexer which names point to the address with the SDK's reverse lookup `resolveAddress`, resolves each of them forward, and shows a name only when exactly one forward answer is the same address. Two matching names, or more than three names listed, show no name. A malicious indexer that maps the address to a name it does not hold gets no name shown. The holder of a name picks its address, and anyone can point a name such as `kaspi-shop` at a shop's address. The detail row reads "ZNS name, set by its holder" and says ZNS does not check who the holder is. With Private lookups (Nym) on, both requests travel the mixnet with no clearnet retry, and the name carries "via Nym". The switch is separate from Private lookups because a reverse lookup hands the indexer the list of addresses the wallet paid, and the mixnet hides who asks, not that list. This is the challenge's reverse lookup idea.
- **Private lookup variant:** branch [`zns-private-lookup`](https://github.com/waynescript1-ctrl/zingo-zns-profile/blob/zns-private-lookup/ZNS_PRIVATE_LOOKUP.md) resolves ZNS names against the whole registry downloaded to the phone. The typed name never reaches the ZNS indexer (see section 3).

[![Zingo · Zcash.me profile check](docs/zcashme-check/video/poster.jpg)](docs/zcashme-check/video/zingo-zcashme-check.mp4)

Bugs found in upstream: nine defects in the `zcash:` request parser and the ZNS name path of upstream Zingo, each with a test that fails on the upstream code, are listed in [docs/UPSTREAM_BUGS.md](docs/UPSTREAM_BUGS.md). This fork fixes all nine.

[76-second video](docs/zcashme-check/video/zingo-zcashme-check.mp4) with subtitles in [English](docs/zcashme-check/video/zingo-zcashme-check.en.srt), [Kazakh](docs/zcashme-check/video/zingo-zcashme-check.kk.srt) and [Russian](docs/zcashme-check/video/zingo-zcashme-check.ru.srt). Screens of every state, request flow and design notes: [ZCASHME_PROFILE_CHECK.md](ZCASHME_PROFILE_CHECK.md). Who can use the checks, what they cost and what each server sees: [docs/ADOPTER_VALUE.md](docs/ADOPTER_VALUE.md).

## Category II: what is asked and where it is

The category asks a user to prove an identity or an access right and to reveal only what the proof needs. In this fork a payer checks who a ZNS name belongs to before paying it, and the owner of a name checks where it leads. Each piece below names its code and its tests.

| Piece | Code | Tests |
| --- | --- | --- |
| ZNS name → address | [`app/uris/resolveZnsName.ts`](app/uris/resolveZnsName.ts), [`app/uris/znsRpc.ts`](app/uris/znsRpc.ts) | `__tests__/resolveZnsName.unit.test.ts`, `__tests__/znsRpc.unit.test.ts` |
| Zcash.me profile check on the review | [`app/uris/zcashMeProfile.ts`](app/uris/zcashMeProfile.ts), [`screens/Confirm/components/ZcashMeNote.tsx`](screens/Confirm/components/ZcashMeNote.tsx) | `__tests__/zcashMeProfile.unit.test.ts`, `__tests__/SendConfirm.zcashMe.flow.unit.tsx` |
| Look-alike check (other alphabets, `rn`/`m`, `0`/`o`, `1`/`l`) | [`app/uris/znsName.ts`](app/uris/znsName.ts), [`app/uris/confusable.ts`](app/uris/confusable.ts) | `__tests__/confusable.unit.test.ts`, `__tests__/Send.nameInput.unit.tsx` |
| Pins and the re-registration warning | [`app/uris/znsPin.ts`](app/uris/znsPin.ts), [`screens/Confirm/components/ZnsPinNote.tsx`](screens/Confirm/components/ZnsPinNote.tsx) | `__tests__/znsPin.unit.test.ts`, `__tests__/Confirm.znsPin.unit.tsx`, `__tests__/SendConfirm.znsPin.flow.unit.tsx` |
| Caution for a name registered in the last day | [`app/uris/znsAge.ts`](app/uris/znsAge.ts), [`screens/Confirm/components/ZnsFreshNote.tsx`](screens/Confirm/components/ZnsFreshNote.tsx) | `__tests__/znsAge.unit.test.ts`, `__tests__/Confirm.znsFresh.unit.tsx` |
| Private lookups over Nym | [`app/uris/lookupTransport.ts`](app/uris/lookupTransport.ts), [`app/uris/lookupRoute.ts`](app/uris/lookupRoute.ts), [`MixnetHttp.kt`](android/app/src/main/java/org/ZingoLabs/Zingo/MixnetHttp.kt) | `__tests__/lookupRoute.unit.test.ts`, `__tests__/privateLookups.unit.test.ts`, `__tests__/privateLookups.noFallback.unit.test.ts`, `__tests__/privateLookups.cacheRoute.unit.test.ts` |
| Public-name note, age of a cached answer, name service down | [`screens/Send/components/RecipientField.tsx`](screens/Send/components/RecipientField.tsx), [`screens/Confirm/Confirm.tsx`](screens/Confirm/Confirm.tsx), [`app/uris/znsAge.ts`](app/uris/znsAge.ts) | `__tests__/Send.typedName.unit.tsx`, `__tests__/Confirm.cachedAnswer.unit.tsx`, `__tests__/privateLookups.unit.test.ts` |
| What this payment shows | [`app/uris/paymentLeaks.ts`](app/uris/paymentLeaks.ts), [`screens/Confirm/components/PaymentLeaksNote.tsx`](screens/Confirm/components/PaymentLeaksNote.tsx) | `__tests__/paymentLeaks.unit.test.ts`, `__tests__/Confirm.leaks.unit.tsx` |
| Check my name (the owner's side) | [`app/uris/nameSelfCheck.ts`](app/uris/nameSelfCheck.ts), [`screens/Receive/components/CheckName.tsx`](screens/Receive/components/CheckName.tsx) | `__tests__/nameSelfCheck.unit.test.ts`, `__tests__/CheckName.unit.tsx`, `__tests__/Receive.nameRequest.unit.tsx` |

What these checks prove is narrow. A ZNS name proves that someone holds the name and pointed it at an address. A wallet or a name proves nothing about a person's legal name, age or status. A Zcash.me profile is published by its owner, and its "verified" flag is Zcash.me's own statement about the address. The review shows what each registry says and pays the ZNS address.

**What each check proves and does not prove**

| Check | Proves | Does not prove |
| --- | --- | --- |
| ZNS lookup | The indexer says the name points at this address | Who holds the name, or that the indexer tells the truth |
| Zcash.me profile | The profile with the same username lists this address, and "verified" is Zcash.me's own statement about it | That the ZNS holder and the profile owner are one person when one operator runs both and lies in both |
| Pin | The name points at the address paid last time | That the first payment went to the right person |
| Registration check | The indexer names the same registration as at the last payment | That the indexer showed every event of the name |
| Fresh-name caution | The indexer places the registration less than 1152 blocks below the server's tip | That an older name is safe: a squatter can wait a day |
| Look-alike check | The typed name does not read like a saved or paid name on this phone | Anything about names this phone never saw, or swaps outside the folded groups |
| Name in History | The holder of the name pointed it at the address paid | Who the holder is |
| Check my name card | This wallet saw ZNS point the name at it, at that block height | A reader cannot check the card itself, only resolve the name again |

## Check it in 5 minutes

On an Android emulator or phone with the app installed (sections 4 and 5) and a mainnet wallet. Only steps 7 and 8 need a balance.

1. **Other alphabet.** Send → paste `аlice.zec`, where the first letter is Cyrillic `а`. You see "Letters from another alphabet" under the field. No lookup is made.
2. **Latin look-alike.** Save a contact named `maria` with any address, for example the wallet's own from Receive. On Send type `rnaria.zec`. You see "Looks like maria" and no lookup is made.
3. **A name.** On Send type a ZNS name you know is registered. After a short pause its row shows the address, shortened. The row adds "registered in the last day" when ZNS places the registration that recently, and "payments are public on the chain" when the address is transparent.
4. **A cached answer.** Wait at least one minute, clear the field and type the same name. The row adds "checked 1 min ago" or more. The answer stays cached for 5 minutes.
5. **Name service down.** Turn the network off and type a name you have not typed yet. The row says the name service could not be reached, that paying by name is not possible now, and to paste the address instead.
6. **Check my name.** Receive → Check my name, type a name and press Check. You see one line for ZNS and one for Zcash.me. When ZNS points at this wallet, a card with Share result appears.
7. **The review (needs a balance).** Pick the found name, enter an amount and open the review. You see "What this payment shows" with the lookups behind it, and, with Check names on Zcash.me off (the default for a new wallet), the button "Check @alice on Zcash.me". Press it to see the profile note. Cancel sends nothing.
8. **Pin warning (needs a balance and a name whose address changes).** Pay a name, have its holder point it at another address, and start a new payment to it. The review warns that the name pointed to a different address and holds the send button until the box is ticked. Without such a name, the story Send / ZNS pin note → Changed shows this state.

Private lookups (Nym) are in Settings → Privacy & Security on Android. With them on, a found name carries "via Nym". On an Android 14 emulator the first lookup took about 40 s ([docs/nym/RUN-ANDROID-2026-12-19.md](docs/nym/RUN-ANDROID-2026-12-19.md)). The 30 s is the deadline of each request (`NYM_TIMEOUT_MS` in `app/uris/lookupTransport.ts`, applied per request in `app/uris/lookupRoute.ts`). The first request also waits for the native module to start a Nym client when the wallet runs none (`lookupEndpoint` in `NymTransportModule.kt`), inside that deadline. A name whose last ZNS action kept its holder costs a second request for its events, with its own 30 s. The Send screen starts the lookup 700 ms after typing stops. The run did not log which of these made up its 40 s.

## Part of a pipeline

This fork is one of five separate projects by the same author. Each works alone and is submitted on its own. Together they follow one gift: Aigerim from Pavlodar helps an animal shelter.

1. Aigerim scans the shelter's QR. The link is checked before she pays (zip321-kit).
2. She pays in tenge, and the shop or fund sees "paid" only after the payment is in a block (Unstoppable Kazakhstan, category I).
3. **She is sure she pays the real shelter: its name leads to its address, with a warning when that address changed (this fork, Zingo × ZNS, category II).**
4. Her gift is hidden, the fund's books are open, and her vote is counted (Ashyq Qor, category IV).
5. The fund decides by rules: discussion, quorum, veto, milestone reports (ZIP 1016).
6. Reports and receipts are sealed in Zcash (Mor, category III).
7. Anyone buys an AI check "does the fund keep its word" for cents in ZEC, and the AI pays for its own model (Overpay).

What this fork does today:

- Step 3. A typed name resolves to its address on Send. Look-alike names are stopped before any lookup. The review shows the Zcash.me profile with the same name and warns when the name now points to another address than at the last payment. All of this is covered by Jest tests and Storybook stories. On an Android 14 emulator a name resolved over clearnet and over Nym. The review and its warnings were not reached there, because the wallet had no balance (section 7).
- Step 1. The `zcash:` request parser fixes nine upstream defects, each shown by a test ([docs/UPSTREAM_BUGS.md](docs/UPSTREAM_BUGS.md)).
- Step 4. History tags AQ1 donations, votes, spends and anchors of the Ashyq Qor fund format, with a donor code search (see *Also in this fork*).
- Step 3 with the fund's own request. The Ashyq Qor donation request of its live testnet round (0.01, an AQ1 memo, no label) is refused by this mainnet wallet, because its address is a testnet one. The same request with a mainnet address shows the AQ1 donation line and no label row: the fund publishes no ZNS name, so there is no name to check (`__tests__/Send.scanEntry.unit.tsx`).
- Steps 2, 5, 6 and 7 are not in this fork.

Repository links of the other projects follow on Sunday.

## 3. Zcash Integration

**Libraries**

| What | Version | Where it is set |
| --- | --- | --- |
| zingolib (Rust wallet and Nym proxy, as a prebuilt Binding Layer) | zingolib commit `1b088d2c63fb798e92799186a2061bcae17260d1`, Android artifact `org.zingolabs:zingo-binding-layer:9.0.0-1b088d2c63fb798e` | [`binding-layer.json`](binding-layer.json) |
| zcashname-sdk (ZNS resolver) | 0.12.0 | [`package.json`](package.json), [`yarn.lock`](yarn.lock) |
| React Native | 0.81.6 | [`package.json`](package.json) |

The wallet, the transaction and the review screen are upstream Zingo. This fork adds the checks before the review. It leaves the transaction as upstream builds it, apart from one case. A memo the user asked for is left out when the recipient is transparent, and the review shows it.

**ZNS resolver.** [`app/uris/resolveZnsName.ts`](app/uris/resolveZnsName.ts) calls zcashname-sdk with its default indexer for the wallet's network. In zcashname-sdk 0.12.0 these are `https://light.zcash.me/zns-mainnet` and `https://light.zcash.me/zns-testnet`. Regtest has no ZNS. Answers are cached in memory for 5 minutes per lookup route, and the recheck before the review skips the cache.

**Zcash.me API.** [`app/uris/zcashMeProfile.ts`](app/uris/zcashMeProfile.ts) calls `GET https://zcash.me/api/lookup/<username>` with a 5 s timeout over clearnet and 30 s over the Nym mixnet. It keeps only a `200` answer with an `application/json` body of at most 64 KB, strips control and bidi characters from every shown field, keeps at most four `https://` links (shown as text, not tappable) and ignores the profile image URL. Answers are cached in memory per lookup route for 10 minutes, up to 200 usernames, and never written to disk.

**What is sent, to which server, and when**

| Server | What it receives | When |
| --- | --- | --- |
| ZNS indexer (`light.zcash.me/zns-mainnet` or `/zns-testnet`) | The name, and the IP address of the phone. With Private lookups (Nym) on, the IP address of a Nym exit node | When the recipient field settles on a name, when a contact sheet resolves a name, again right before the review for a saved contact, in Check my name, for the ZNS name in the label of a scanned request (at once with Private lookups on, after a press of Check with it off), when the review checks a name again over Nym (mainnet only), and when the user presses Check again on a contact in the address book. Mainnet and testnet. This is upstream Zingo behaviour. For a name whose last action was an `update`, a second request on the same route asks for the name's events (`events`, the bare name, 50 per page) to find its registration |
| ZNS indexer, reverse lookup | A unified address the wallet paid, as the `resolve` query with a limit of 5, then up to 3 of the names it returned for the forward check. The phone's IP address, or a Nym exit's with Private lookups (Nym) on | Only with Show names in history on, when a History row or a payment detail shows a sent payment to an address that is not a contact. Two addresses at a time. Answers stay in memory for 30 minutes per network, a failure for 1 minute, and are forgotten when either switch changes. Transparent and Sapling addresses are never sent, because ZNS registrations hold unified addresses only |
| `zcash.me` | The bare username in lower case (`alice` for `alice.zcash`), and the IP address of the phone. With Private lookups (Nym) on, the IP address of a Nym exit node | Mainnet only, with the switch on: 400 ms after the user picks a ZNS name or a contact saved with one on Send, at the review (served from the same cached request), when the user presses the one-time check on the review, when the owner presses Check in Check my name, and when the user presses Check now in the address book. A name typed and found, but not picked, sends nothing to zcash.me. With the switch off, only after a press on the review's one-time check |
| lightwalletd and the Nym mixnet, through zingolib | Upstream Zingo traffic: wallet sync, and every payment over the mixnet | Unchanged by this fork |

**What remains on the phone:** the payment address, the amount and the memo are never sent to zcash.me. The amount and the memo are never sent to the ZNS indexer, and a paid address reaches it only with Show names in history on. A name with a non-ASCII letter, or outside `^[A-Za-z0-9_-]{1,62}$`, reaches no server, and neither does a Latin name that reads like a saved or paid name. A bare word that starts like an address (`t1`, `u1`, `zs`…) is never looked up as a name. The address pins (`zns:pins:<wallet id>`, address fingerprints with the txid and height of the name's registration) the Zcash.me outcome kept per sent payment (`zcashme:sent:<wallet id>`, newest 200, no address) and the day of the last payment to or check of each pinned name (`zns:checked:<wallet id>`, a UTC day number per bare name), and the Only checked recipients switch (`send:checked-only:<wallet id>`) live in the app's key-value store and are deleted with the wallet.

**Who can see what:** by default both lookups go over clearnet HTTPS, outside the mixnet, as upstream Zingo already does for ZNS. The operator of the ZNS indexer and the operator of zcash.me can see the IP address together with the name looked up. With Private lookups (Nym) on, both requests go through the Nym proxy that zingolib already runs in the app for Mixnet Mode, and the servers see the name with a Nym exit address. The entry gateway sees the phone's address and no destination. The full table is in [docs/nym/README.md](docs/nym/README.md#who-sees-what). They do not see the amount, the memo or whether a payment was sent. The payment itself is a Zcash transaction sent by zingolib over the Nym mixnet, as in upstream Zingo.

**Threat model.** [docs/THREAT_MODEL.md](docs/THREAT_MODEL.md) lists each privacy and security statement of this section, the observer it concerns and the Jest test that checks it. It also lists what the fork leaves unprotected.

**Lookups over the Nym mixnet.** [`app/uris/lookupTransport.ts`](app/uris/lookupTransport.ts) picks the route from the setting and sends each request on that route's transport only. The Nym transport calls a new native method, `NymTransportModule.mixnetHttpRequest` ([Kotlin](android/app/src/main/java/org/ZingoLabs/Zingo/MixnetHttp.kt)), which sends an `https` GET or POST through the SOCKS5 endpoint of the zingolib Nym proxy shim. zingolib's own `mixnetFetch` is GET-only and cannot carry the ZNS JSON-RPC call. Over the mixnet the ZNS call is built in [`app/uris/znsRpc.ts`](app/uris/znsRpc.ts), the same `resolve` method the SDK sends. The deadline is 30 s. The name check right before the review waits 33 s over the mixnet and 8 s over clearnet.

**Private lookup branch.** On [`zns-private-lookup`](https://github.com/waynescript1-ctrl/zingo-zns-profile/blob/zns-private-lookup/ZNS_PRIVATE_LOOKUP.md) the resolver no longer sends the typed name. It downloads the whole registry with `listAllRegistrations` (pages of 500 names, at most 40 pages), builds a name → address map in memory and looks the name up on the phone. The indexer learns that this IP downloaded the list, and when, but not which name. The download happens on the first lookup, after the 5-minute cache runs out, and before a payment to a saved name or a Check my name when the registry is 60 s old or older. A registry above the 40-page cap resolves as a network error: there is no fallback that sends the name. On that branch the only name that leaves the phone goes to zcash.me, and the Settings switch turns that request off.

## 4. Installation

**Without building (about a minute):** the pre-release [build-weekend-2026-rc2](https://github.com/waynescript1-ctrl/zingo-zns-profile/releases/tag/build-weekend-2026-rc2) has `zingo-zns-profile-arm64.apk` (arm64, Android 9+, JavaScript bundled, debug-signed, Zcash mainnet), built from `768063e`, SHA-256 `f9a0e803a4732ed3553d3197cd5c4d6cc6e190bebb1f5d8d47284339c05c9e00`. Check it with `shasum -a 256`, install with `adb install`, create a new wallet without funds, open Send and type a name such as `aaron.zec`. It ran on an Android 14 emulator on 19 Dec 2026, not on a phone: the name resolved via Nym, and a `zcash:` link opened from another app with `label=aaron.zec` and a different address showed the red QR label row with its own Why? text and tick. Commits after `768063e` need a build from source.

Prerequisites, from [docs/android_developer_quickstart.md](docs/android_developer_quickstart.md):

- Node at the version in [`.nvmrc`](.nvmrc) (24.22.0, and `package.json` requires `>=22.13.0`). `nvm install` reads `.nvmrc`.
- Yarn 1 (`packageManager` is `yarn@1.22.22`).
- OpenJDK 18.
- Android SDK command-line tools, Platform API 36, Build-Tools 35.0.0, NDK 28.2.13676358, CMake.
- `ccache` on `PATH` (the Android C++ build fails without it).
- `ANDROID_HOME` and `JAVA_HOME` set as in the quickstart.
- Network access to `ghcr.io` for the first build: the Gradle build fetches the prebuilt zingolib Binding Layer pinned in `binding-layer.json`. No Rust toolchain is needed.
- For iOS: macOS with Xcode and CocoaPods, see [docs/ios_developer_quickstart.md](docs/ios_developer_quickstart.md).

Tests and Storybook need only Node and Yarn.

Dependencies are the packages in `package.json` (React Native 0.81.6, `zcashname-sdk` 0.12.0) and the zingolib Binding Layer pinned in `binding-layer.json`.

Installation steps:

```sh
git clone https://github.com/waynescript1-ctrl/zingo-zns-profile.git
cd zingo-zns-profile          # default branch: zns-profile-verification
nvm install                   # Node from .nvmrc
yarn                          # installs dependencies
```

`yarn` runs `postinstall`, which applies `patch-package` and runs `node scripts/generate-swapkit-secrets.js`. That script writes the gitignored `app/swap/swapKitSecrets.ts`. Without a `SWAPKIT_API_KEY` environment variable it writes a placeholder, which is enough for TypeScript, Jest, Storybook and a build. Only swaps (an upstream feature, not part of this entry) need a real key. If the file is missing, run `node scripts/generate-swapkit-secrets.js` again.

Optional: `scripts/verify-from-clone.sh [repository URL] [branch]` does the same from a fresh clone in a new temporary directory (by default this fork, branch `zcashme-profile-check`): `yarn install --frozen-lockfile` with the placeholder swapKit file, then `tsc --noEmit`, `eslint .` and `jest --maxWorkers=1`, and prints the Jest totals and the path of the logs. It builds no app. The full Jest run takes several minutes.

## 5. Running the Project

Configuration requirements: none for tests and Storybook. The app needs `android/local.properties` with `sdk.dir`, as in the quickstart. Private lookups (Nym) are off by default and turn on in Settings.

**Android app**

```sh
yarn start                    # Metro bundler, in its own terminal
yarn android:prod             # builds prodDebug and installs it on a running emulator or device
```

Or open `android/` in Android Studio, pick the `prodDebug` build variant and run `app`. An AVD with API 30 or higher matching the CPU (`arm64-v8a` on Apple Silicon, `x86_64` otherwise) is recommended in the quickstart.

**Network.** Zingo fixes the network (Mainnet, Testnet or Regtest) when a wallet is created. Testnet is supported: ZNS names resolve on testnet through `light.zcash.me/zns-testnet`, and the lookalike row, the pins with their address and registration warnings, and the fresh-name caution work there too. Each wallet keeps its own pins, and a wallet holds one network. The Zcash.me check, Check my name and the address book lines run on mainnet only, because Zcash.me profiles hold mainnet addresses (on testnet the comparison would always say "another address").

**Storybook (no wallet, no phone)**

```sh
yarn storybook:web            # http://localhost:6006
```

## 6. Testing

**Automated**

```sh
npx jest                      # whole suite
npx tsc --noEmit              # TypeScript
npx eslint .                  # ESLint
```

| Check | Result on this branch |
| --- | --- |
| `npx jest` | 412 suites, 3428 tests, all pass (full run on 19 Dec 2026 at `768063e`, `--maxWorkers=1`). Later commits change the totals; the CI run of a commit (`ci.yaml` calls `jest-test.yaml`) has its own |
| `npx tsc --noEmit` | No errors on the commit that last edited this table |
| `npx eslint .` | 0 errors, 14 warnings, all in upstream files (same run) |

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
mkdir /tmp/nymproof && (cd /tmp/nymproof && npm init -y && npm i @nymproject/mix-fetch@3.1.2 tsx@4)
MIX_FETCH=/tmp/nymproof/node_modules/@nymproject/mix-fetch/dist/index.js \
  /tmp/nymproof/node_modules/.bin/tsx --tsconfig scripts/nym-proof/tsconfig.json \
  scripts/nym-proof/run.ts zooko aarnott
```

Expected results: Jest, TypeScript and ESLint pass with no errors. The mixnet run prints one table row per request. The recorded runs are in [docs/nym/RUN-2026-12-19.md](docs/nym/RUN-2026-12-19.md).

What each test file covers is listed in [ZCASHME_PROFILE_CHECK.md → Tests](ZCASHME_PROFILE_CHECK.md#tests).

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
5. **Private lookups (Nym).** Settings → Privacy & Security → Private lookups (Nym) on, save, then type a ZNS name on Send. Expected: the name row shows "via Nym", and the review's Zcash.me note carries the "via Nym" tag. With the network off, expected: a row that starts "Could not reach the name service" and says to paste the address instead. The name lookup over Nym ran once on an Android 14 emulator and showed "via Nym" after about 40 s for the first lookup ([docs/nym/RUN-ANDROID-2026-12-19.md](docs/nym/RUN-ANDROID-2026-12-19.md)). The review and the network-off case were not run.
6. **Check my name.** Receive → Check my name under the address card, type a name. Expected: one line for ZNS and one for Zcash.me, accent with a check mark when the name points to this wallet, danger with a cross when it points elsewhere. No funds needed.

## 7. Project Limitations

**Incomplete features**

- The check runs on mainnet only. Zcash.me profiles hold mainnet addresses. A testnet wallet shows no Zcash.me note, Check my name or address book line. Its pins and their warnings work as on mainnet.
- The fork reads Zcash.me profiles and does not register or edit names in ZNS or on Zcash.me.
- Profile links are shown as text and cannot be tapped, and the profile picture is not shown. Both are deliberate (no second request to a third host).
- A Zcash.me username and a ZNS name are matched by exact text after normalization. Zingo never guesses that two spellings belong to one person.
- The Latin look-alike check knows only the names on this phone. A first payment to `a1ice` with no `alice` saved or paid passes, as does `alice2`. A user who means `rnaria` while `maria` is saved pays it by address.

**Known issues**

- Name registered again: the indexer fields were read from one mainnet run of zcashname-sdk 0.12.0 on 2026-12-19 (`listAllRegistrations`, `events` and `resolveName` for `zecsy` and `craftsoldier`, 437 `claim` events and 2 `update` events). The live indexer writes the actions in lower case and names `sale` and `auction`, where the SDK types name `BUY`. Zingo treats `claim`, `register`, `buy`, `sale` and `auction` as a new holder and `update`, `list` and `delist` as the same holder. Any other action, a failed `events` request, or a name with more than 50 events since its registration reads as an unread registration. The review then says it could not check the registration, and holds the payment for the tick when the pin of the name holds a registration. No re-registration happened on mainnet during the work, and the warning ran only as Jest tests with a mocked indexer.
- What this payment shows: a unified address with only a transparent receiver counts as shielded in the note. The note lists the lookups behind the review. The lookups on the Send screen while the user types (the name lookup, the Zcash.me prefetch) are absent from it.

- The checks of this entry ran as Jest tests with a mocked network, one live call to the Zcash.me API from a shell, and the web Storybook. The screenshots in [ZCASHME_PROFILE_CHECK.md](ZCASHME_PROFILE_CHECK.md) and the video are Storybook renders with sample data. On 19 December 2026 the fork ran on an Android 14 emulator with an empty mainnet wallet: a ZNS name resolved on Send over clearnet and over Nym, and Settings showed the three switches ([docs/nym/RUN-ANDROID-2026-12-19.md](docs/nym/RUN-ANDROID-2026-12-19.md)). The Review and Confirm screens need a balance and were not reached there. The repository records no run on an Android device or iOS.
- iOS is not covered by this entry: nothing in it was built or tried on iOS.
- By default both lookups go over clearnet, outside the Nym mixnet: the ZNS indexer (on the main branch) and zcash.me see the IP address with the name. Private lookups (Nym) changes that and is off by default.
- Private lookups (Nym): the lookup code ran over the real mixnet from a Mac with Nym's `mixFetch` ([docs/nym/RUN-2026-12-19.md](docs/nym/RUN-2026-12-19.md)). The Android native path (`mixnetHttpRequest` through the zingolib proxy shim) compiles against react-android 0.81.6 and the pinned Binding Layer classes, ran on a desktop JVM through a local SOCKS5 relay (not Nym), and ran on an Android 14 emulator through the zingolib Nym proxy: `abraham.zec` resolved with "via Nym" after about 40 s ([docs/nym/RUN-ANDROID-2026-12-19.md](docs/nym/RUN-ANDROID-2026-12-19.md)). It was not run on a physical device. iOS has no native method yet. Settings there hides the switch, and a setting that is already on keeps failing closed with the mixnet message until the user turns it off. The transport selection with the default wiring is tested against a stand-in native module (`__tests__/lookupRoute.unit.test.ts`). A first request over the mixnet took 5 to 13 s in the Mac runs. The private lookup branch removes the name from the indexer request. zcash.me receives it while the switch is on.
- The private lookup branch downloads the whole registry (439 names, about 140 KB on mainnet on 2026-12-18, per [ZNS_PRIVATE_LOOKUP.md](https://github.com/waynescript1-ctrl/zingo-zns-profile/blob/zns-private-lookup/ZNS_PRIVATE_LOOKUP.md)). Above 20 000 names it stops resolving rather than sending the name.
- Names in History: the reverse lookup ran against the mainnet indexer from a shell with zcashname-sdk 0.12.0 (`resolveAddress` with a limit of 5, then `resolveName` of the first name returned the same address). In the app it ran only as Jest tests with a mocked indexer and in Storybook with stored sample names. Only sent payments have a counterparty address. A received payment has no sender address in Zcash and shows no name. A unified address with more than one name that passes the forward check shows no name.
- Building the app needs network access to `ghcr.io` for the prebuilt zingolib bundle.
- The upstream defects in [docs/UPSTREAM_BUGS.md](docs/UPSTREAM_BUGS.md) were shown with Jest tests against the upstream files. The on-screen steps in that file were not recorded on a device. Upstream still refuses a `zcash:` request with an unknown parameter that ZIP 321 says to ignore, and this fork keeps that.

## Before and during the event

The event started on Saturday 19.12.2026 at 11:00 UTC+5 (06:00 UTC).

- The fork starts from upstream `dev` at `93dc58abb778860cd6a7ed445042fa42e44ad86f` (Zingo Labs, 2026-12-18 16:27 UTC). Everything in upstream Zingo, ZNS resolution in Send included, existed before this fork.
- On this branch, 153 commits sit on top of `93dc58a`, from 2026-12-18 17:14 UTC to 2026-12-19 04:30 UTC. **All 153 were made before the event started.** They hold the entry as it was at the start: the Zcash.me check, the review notes, the pins, the lookalike rule, Check my name, the address book lines, the Settings switch, the tests, the Storybook stories, the screenshots and the video. Together they change 160 files (+12 972 / −106 lines, images included).
- The last commit before the start is `f6a41ee63136761ddbf97b40e00ec55fc3296885` (2026-12-19 04:30 UTC).
- The [`zns-private-lookup`](https://github.com/waynescript1-ctrl/zingo-zns-profile/tree/zns-private-lookup) branch has 14 more commits, the last on 2026-12-19 02:18 UTC, also before the start.
- **During the event (19.12):** private lookups over Nym. The work covered the `Private lookups (Nym)` switch, the native `mixnetHttpRequest` (GET and POST through the wallet's Nym SOCKS5 proxy), the no-fallback rule, the *via Nym* tags and the mixnet run log in [`docs/nym/RUN-2026-12-19.md`](docs/nym/RUN-2026-12-19.md). Then fixes found in review: the 33 s mixnet deadline for the pre-payment name check, the switch hidden where the app has no mixnet request, the mixnet message in Check my name and Check now, and Check my name cleaning a pasted name as Send does.
- After the start, this README was rewritten to follow the hackathon template and the upstream README moved to `docs/UPSTREAM_README.md`. Any later commit is listed by:

```sh
git log --since=2026-12-19T06:00:00Z --format='%H %cI %s'
```

Times are git commit times.

## Challenge

- Submitted to the **Zingo × Zcash Name Service Challenge**, category **II Identity**. It is one of five separate projects by the same author (see Part of a pipeline), each submitted on its own.

## Existing work and AI assistance

- **Upstream (not ours):** Zingo Mobile (Zingo Labs): the whole wallet, ZNS resolution in Send included; see License and credits.
- **Ours:** every commit on this branch after the upstream base named in *Before and during the event*.
- **AI:** The code, the tests and the documentation, this README included, were written with Claude Code (Anthropic) under the direction of the project's single author.

## License and credits

- Zingo Mobile is by Zingo Labs, under the MIT License ([`LICENSE`](LICENSE), "Copyright (c) 2026 The Zingoista Movement"). Upstream: https://github.com/zingolabs/zingo-mobile.
- The changes in this fork are released under the same MIT License.
- Only our changes: [compare `93dc58a`…`zns-profile-verification`](https://github.com/waynescript1-ctrl/zingo-zns-profile/compare/93dc58abb778860cd6a7ed445042fa42e44ad86f...zns-profile-verification).
- ZNS: [zcashname-sdk](https://www.npmjs.com/package/zcashname-sdk). Profiles: [Zcash.me](https://zcash.me).
- This repository is an independent fork for a hackathon entry and is not endorsed by Zingo Labs.
- The README of the original app: [docs/UPSTREAM_README.md](docs/UPSTREAM_README.md).

## This fork and Zeno

[Zeno (ToxGL/zingo-pc)](https://github.com/ToxGL/zingo-pc) is another fork for the same challenge. We read its README and four source files through the GitHub API on 19 Dec 2026 (`src/utils/zns.ts`, `src/components/send/recheckZnsContacts.ts`, `src/components/sideBar/components/PayURIModal.tsx`, `public/paymentUri.js`). We did not run it.

| | This fork | Zeno |
| --- | --- | --- |
| Platform | Zingo mobile (React Native); ran on an Android 14 emulator | Zingo PC, a desktop Electron app (its README) |
| Name lookup on Send | Yes | Yes (`src/utils/zns.ts`) |
| Zcash.me profile with a mismatch warning | Yes, a warning on the review | Yes, Confirm locked behind an alert and a check box (its README) |
| Lookups over Nym | Yes, off by default | Yes, HTTPS POST over Nym in its own zingolib fork (its README) |
| Names in History | Yes, off by default | Yes (its README) |
| Re-check of saved contacts' names | Yes | Yes (`recheckZnsContacts.ts`) |
| Name registration, petitions | No | Yes (its README) |
| Names outside a to z and 0 to 9 | A row "Letters from another alphabet", no lookup | The name pattern refuses them (`zns.ts`); what the screen says: not verified |
| The label of a payment request checked against ZNS | Yes | Not found in the files read; not verified for the whole repository |

One thing this fork has that we did not find in Zeno: a scanned, pasted or linked payment request whose label names a ZNS name is checked against ZNS, and Review waits for a tick unless ZNS points that name at the address of the request.

## Also in this fork

Not part of the ZNS entry, listed for completeness. Details in [ZCASHME_PROFILE_CHECK.md](ZCASHME_PROFILE_CHECK.md#aq1-fund-memos) and [FORK_README.md](FORK_README.md):

- AQ1 fund memos: History tags donations, votes, spends and anchors of the Ashyq Qor fund format, with a donor code search and campaign totals.
- Zingo in Kazakh: Settings → Language → Қазақша.
