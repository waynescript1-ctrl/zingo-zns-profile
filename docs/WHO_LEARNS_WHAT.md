# Who learns what from a name lookup

This page lists, for each name lookup the wallet makes, what each party on the path can learn. It is read from the code on this branch. Each row names the file it comes from. It describes the requests the code sends, not a capture of device traffic.

## The lookups

| Lookup | When it runs | Request | Code |
| --- | --- | --- | --- |
| Forward ZNS | A typed name settles on Send, the review re-checks a name saved in the address book, Check now in the address book, Check my name on Receive | JSON-RPC `resolve` with the name as `query`, then `events` for that name (at most 50) to read its registration | `app/uris/resolveZnsName.ts`, `app/uris/znsRpc.ts` (`znsResolveRequest`, `znsEventsRequest`) |
| Reverse ZNS | Only with Settings → Show names in history on (off by default, `historyNames = false` in `app/AppState/classes/SettingsFileClass.ts`). One per unified address the wallet paid that is missing from the address book | `resolve` with the address as `query` and a limit of 5, then a forward lookup of each name it returns | `app/uris/reverseZns.ts`, `app/uris/znsRpc.ts` (`znsReverseRequest`), `app/hooks/useHistoryName.ts` |
| Zcash.me profile | On mainnet, with Check names on Zcash.me on (off by default, `zcashMeCheck = false`) or when the user presses the check button | `GET https://zcash.me/api/lookup/<name>` | `app/uris/zcashMeProfile.ts` (`LOOKUP_URL`) |

The ZNS indexer is `https://light.zcash.me/zns-mainnet` or `/zns-testnet` (`ZNS_INDEXER` in `app/uris/znsRpc.ts`, the same hosts as zcashname-sdk 0.12). The payment address, the amount and the memo are never part of a forward lookup or a Zcash.me lookup (`__tests__/SendConfirm.zcashMe.flow.unit.tsx`). Answers are cached in memory only, by route (`app/uris/resolveZnsName.ts`, `app/uris/reverseZns.ts`, `app/uris/zcashMeProfile.ts`).

## Private lookups off (the default)

With `privateLookups = false` the forward and reverse ZNS lookups go through zcashname-sdk and the Zcash.me lookup through `fetch`, from the phone's own IP address (`app/uris/resolveZnsName.ts`, `app/uris/reverseZns.ts`, `app/uris/zcashMeProfile.ts`).

| Party | Forward lookup | Reverse lookup |
| --- | --- | --- |
| Wallet server (lightwalletd, `zec.global` by default) | Nothing. No lookup is sent to it | Nothing |
| ZNS indexer (`light.zcash.me`) | The name, the phone's IP address, the time | Each paid unified address, the phone's IP address, the time, then the names it returned as forward lookups |
| `zcash.me` | The name, when the profile check runs, with the phone's IP address | Nothing |
| Nym | Nothing | Nothing |
| The phone's network (ISP, Wi-Fi operator) | DNS queries and TLS connections to `light.zcash.me` and `zcash.me`, and their timing and size. TLS hides the name | The same, for `light.zcash.me` |

## Private lookups on (Nym)

With Settings → Private lookups (Nym) on, every lookup above goes through `lookup()` with the route `nym` (`app/uris/lookupRoute.ts`), through `mixnetHttp` to the Nym proxy in the app (`app/walletBackend/utils/mixnetHttp.ts`). A lookup the mixnet cannot carry fails and is not sent over clearnet (`sendLookup` in `app/uris/lookupTransport.ts`, `__tests__/privateLookups.everyCaller.unit.test.ts`).

| Party | Forward lookup | Reverse lookup |
| --- | --- | --- |
| Wallet server (lightwalletd) | Nothing | Nothing |
| ZNS indexer (`light.zcash.me`) | The name and the IP address of a Nym exit, the time | Each paid unified address and a Nym exit's IP address. The list of paid addresses still reaches it, which is why this switch is separate |
| `zcash.me` | The name, when the profile check runs, and a Nym exit's IP address | Nothing |
| Nym entry gateway | The phone's IP address and Sphinx packets it cannot read | The same |
| Nym exit | The destination host and port, and the timing and size of the TLS stream. TLS to the server hides the request | The same |
| The phone's network | Traffic to a Nym entry gateway. No DNS query for the lookup host: OkHttp hands the hostname to the SOCKS5 proxy unresolved (`docs/nym/README.md`) | The same |

The mixnet hides who asks, not what is asked. The name and the paid addresses still reach the indexer, unless Match names locally is on.

## Match names locally (a third mode)

Settings → Match names locally (download the registry) is off by default (`localRegistry = false` in `app/AppState/classes/SettingsFileClass.ts`). With it on, the wallet downloads every registered name with JSON-RPC `resolve` and an empty `query`, 100 names a page and at most 40 pages (`app/uris/znsRegistry.ts`). It keeps the names in memory and answers the forward lookup, the reverse lookup of History, the address book re-check and Check my name from them. No request carries a name or an address you look up (`__tests__/localRegistry.lookups.unit.test.ts`). The download goes through `lookupOn` with the route of Private lookups: over Nym only when that is on, direct when it is off (`__tests__/znsRegistry.unit.test.ts`, `__tests__/privateLookups.everyCaller.unit.test.ts`).

One emulator run on 19 Dec 2026 matched this over Nym: 439 names in 5 pages per download, two downloads with the same SHA-256, and the app's counters at "ZNS indexer: 10, over Nym: 10" and "zcash.me: 0" after the second ([screenshot](img/live-local-registry-settings.png)). Between the two, the lock screen cleared the registry from memory. The counters are the app's own. No capture of the run's traffic exists.

| Party | Private lookups off | Private lookups on (Nym) |
| --- | --- | --- |
| Wallet server (lightwalletd) | Nothing | Nothing |
| ZNS indexer (`light.zcash.me`) | That the phone downloaded the registry, how often, the phone's IP address | That someone downloaded the registry, how often, a Nym exit's IP address |
| `zcash.me` | The name, when the profile check runs, with the phone's IP address. This mode does not change it | The name and a Nym exit's IP address |
| Nym entry gateway and exit | Nothing | As in the Nym table above, for the registry pages |
| The phone's network | DNS and TLS to `light.zcash.me` for the pages | Traffic to a Nym entry gateway |

Each page is about 32 KB for 100 names by the 140 KB for 439 names measured on 2026-12-18, under the 64 KB answer limit of the mixnet request (`MIXNET_HTTP_MAX_BODY` in `MixnetHttp.kt`). A page above 64 KB fails the download as too large on either route, so a cut answer is never read. Zingo downloads the registry again when it is older than five minutes, and before a payment when it is older than a minute. A failed download shows no name and is tried again after 30 s, or at once before a payment. With 4,000 records or more the download fails as too large, and 3,999 is the most it keeps. The registry is gone when the setting goes off, Private lookups change, the wallet switches or closes, and when the app restarts (`__tests__/localRegistry.memoryOnly.unit.tsx`).

A name whose last action was `update`, `list` or `delist` comes with no registration in the registry page. Zingo sends no `events` request for it in this mode and shows it as a registration it could not read, the same line as when `events` fails. A name whose last action handed it to a holder (`claim`, `register`, `buy`, `sale` or `auction`) carries its txid and height in the page, and Zingo reads its registration from there.

The time to download the registry over Nym was not measured. The address book re-check before a payment gives up after 33 s over the mixnet, and a slower download reports the name as unchecked.

## Each name feature, party by party

One row per name feature. "Nym gateway" means the entry gateway and exit of the Nym table above, and it carries the request only with Private lookups on. With Match names locally on, each ZNS lookup in this table reads the downloaded registry instead, and the indexer sees only the registry pages (`__tests__/localRegistry.lookups.unit.test.ts`). No name feature sends a request to the wallet server: every lookup host comes from `ZNS_INDEXER` in `app/uris/znsRpc.ts` or `LOOKUP_URL` in `app/uris/zcashMeProfile.ts` (`__tests__/networkMap.unit.test.ts`).

| Feature | ZNS indexer | Nym gateway | `zcash.me` | Wallet server (lightwalletd) | Nobody | Backed by |
| --- | --- | --- | --- | --- | --- | --- |
| A name typed on Send | The name, once the field rests for 700 ms. `MARIA.ZEC`, `Maria.Zcash` and `maria.zec` within five minutes make one request, for `maria` | With Private lookups on | Nothing | Nothing | | `__tests__/Send.nameInput.unit.tsx`, `__tests__/znsCache.letterCase.unit.test.ts`, `__tests__/privateLookups.everyCaller.unit.test.ts` |
| The re-check of a saved name before the review | The name | With Private lookups on | Nothing | Nothing | | `__tests__/privateLookups.everyCaller.unit.test.ts` (`the contact re-check before the review`) |
| Check now in the address book | The name, on the press only | With Private lookups on | Nothing | Nothing | | `__tests__/AddressBook.recheck.unit.tsx` |
| Check my name on Receive, mainnet only | The name | With Private lookups on | The name, with the Zcash.me check on | Nothing | | `__tests__/CheckName.unit.tsx`, `__tests__/privateLookups.everyCaller.unit.test.ts` |
| Names in History (off by default) | Each paid unified address missing from the address book, then the names it returned | With Private lookups on | Nothing | Nothing | Everyone, with the setting off | `__tests__/History.znsNames.unit.tsx`, `__tests__/privateLookups.everyCaller.unit.test.ts` |
| The Zcash.me profile check, mainnet only (off by default) | Nothing | With Private lookups on | The name, never the address, the amount or the memo | Nothing | Everyone, with the setting off and no press | `__tests__/SendConfirm.zcashMe.flow.unit.tsx`, `__tests__/Settings.zcashMe.unit.tsx` |
| The label of a `zcash:` QR code | The label name, through the forward lookup | With Private lookups on | Nothing | Nothing | | `__tests__/privateLookups.everyCaller.unit.test.ts` (the QR label check) |
| A name with letters from another alphabet | Nothing | Nothing | Nothing | Nothing | Yes | `__tests__/Send.nameInput.unit.tsx` |
| A `zcash:` URI whose address is a name | Nothing | Nothing | Nothing | Nothing | Yes | `__tests__/Send.nameInput.unit.tsx` |
| Names in memos and look-alikes of saved names | Nothing | Nothing | Nothing | Nothing | Yes | `__tests__/privateLookups.everyCaller.unit.test.ts` (name checks that send nothing) |
| A pasted address held by an address book entry | Nothing | Nothing | Nothing | Nothing | Yes | `__tests__/Send.adversarial.unit.tsx` |
| The moved-name warning on the review | Nothing beyond the lookup above it. The saved address comes from the device | Nothing | Nothing | Nothing | | `__tests__/Confirm.znsPin.unit.tsx` |
| The note "first payment to this name" | Nothing. It reads History and the records of past name payments on the device | Nothing | Nothing | Nothing | Yes | `__tests__/Send.typedName.unit.tsx`, `app/uris/paidHistory.ts` |

## What this page does not show

- No device traffic capture backs these tables. `scripts/verify-no-clearnet.sh` runs the tests of the no-fallback rule, and `scripts/e2e-nym-capture.md` describes a capture that was not run.
- Whether the Nym proxy library makes its own DNS or HTTPS requests at start was not measured.
- The wallet's own sync with the wallet server is outside this page.
