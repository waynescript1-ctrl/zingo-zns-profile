# Who can use this, and what they get

This page is for a wallet team or a name service deciding whether to take the name checks of this fork. Numbers were counted on 19 Dec 2026 at commit `8a1d1a7`. The full description is in [README.md](../README.md) and [ZCASHME_PROFILE_CHECK.md](../ZCASHME_PROFILE_CHECK.md).

## For whom

| Who | Why it fits |
| --- | --- |
| Zingo | The checks sit in front of Zingo's own ZNS payment path and leave the transaction as Zingo builds it. |
| Other Zcash wallets that pay ZNS names | The checks are plain TypeScript in `app/uris/` and know nothing about display. A wallet in another language can follow the same rules and test cases. |
| Zcash Name Service | Wallets that warn when a name moves to another address or is registered again lower the worth of a stolen or re-registered name to its new holder. |
| Zcash.me | The profile and its "verified" flag are shown at the moment of payment, where they matter. |

## What they get

- A name check before paying. The review shows the Zcash.me profile with the same name: verified, unverified, or holding another address.
- A warning when the address changed. After each payment Zingo keeps a fingerprint of the address paid. If the name later points elsewhere, or was registered again, the send button waits until the user ticks a box.
- Look-alike names stopped on the phone. A letter from another alphabet, or a Latin look-alike of a saved or paid name (`rnaria` for `maria`), reaches no server.
- Private lookups over Nym. With the switch on, the ZNS and Zcash.me requests travel the Nym mixnet and are never retried over clearnet. Each route keeps its own cache. A lookup on the Nym route never takes an answer cached by a clearnet lookup.

## What to do

The size of the change, counted with `git diff --stat 93dc58abb778860cd6a7ed445042fa42e44ad86f..8a1d1a7`:

| Part | Files | Lines added | Lines removed |
| --- | --- | --- | --- |
| Whole fork | 297 | 32 013 | 544 |
| Without `.md` files, images, snapshots and translations | 234 | 25 293 | 208 |
| Lookup and check logic, `app/uris/` | 27 | 3 223 | 67 |
| Review screen, `screens/Confirm/` | 17 | 1 232 | 13 |
| Send screen, `screens/Send/` | 9 | 1 104 | 33 |
| Receive screen (Check my name, Request with my name), `screens/Receive/` | 6 | 450 | 5 |
| Android native mixnet request, `android/app/src/main/` | 2 | 129 | 0 |
| Translations, `app/translations/` (Kazakh included) | 6 | 3 440 | 35 |
| Tests, `__tests__/` | 106 | 16 546 | 13 |

For Zingo the branch [`pr/zcashme-check`](https://github.com/waynescript1-ctrl/zingo-zns-profile/tree/pr/zcashme-check) holds the code in one commit per area. For another wallet the place to start is `app/uris/` and the tests named in the table *Category II: what is asked and where it is* of [FEATURES.md](FEATURES.md#category-ii-what-is-asked-and-where-it-is).

## What it costs

- No server of the fork's own and no API key. The lookups go to the ZNS indexer and to `zcash.me`, which Zingo or the user already relies on.
- Over Nym a lookup can take tens of seconds. The one recorded Android run took about 40 s for the first name.

What is not measured: how many payments to a wrong name the checks would stop. No such data exists.

## Security

What each server sees is listed in [INTEGRATION.md](INTEGRATION.md), table *What is sent, to which server, and when*. In short:

- The ZNS indexer sees the name looked up, and the phone's IP address unless Private lookups (Nym) is on. It sees a paid address only with Show names in history on.
- zcash.me sees the bare username and the phone's IP address unless Private lookups (Nym) is on. It is asked on mainnet only, and with the Zcash.me switch off only after a press on the review.
- Neither sees the amount, the memo, or whether a payment was sent.
- With Nym on, the servers see a Nym exit address, and the Nym entry gateway sees the phone's address with no destination.

What each check proves and does not prove is in the table under [Category II](FEATURES.md#category-ii-what-is-asked-and-where-it-is). The checks inform the user. The payment always goes to the address ZNS returned.

Not covered: the pin warning and the Zcash.me note on the review were not reached on a device. A testnet Review on the emulator showed the fresh-name card and the request label check, with nothing sent. iOS was not built.
