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

The mixnet hides who asks, not what is asked. The name and the paid addresses still reach the indexer.

## Local registry mode

This branch has no local registry mode. Every forward lookup sends the name. The unmerged branch [`zns-private-lookup`](https://github.com/waynescript1-ctrl/zingo-zns-profile/blob/zns-private-lookup/ZNS_PRIVATE_LOOKUP.md) downloads the whole registry and matches the name on the phone, over clearnet only. It is not in the APK.

## What this page does not show

- No device traffic capture backs these tables. `scripts/verify-no-clearnet.sh` runs the tests of the no-fallback rule, and `scripts/e2e-nym-capture.md` describes a capture that was not run.
- Whether the Nym proxy library makes its own DNS or HTTPS requests at start was not measured.
- The wallet's own sync with the wallet server is outside this page.
