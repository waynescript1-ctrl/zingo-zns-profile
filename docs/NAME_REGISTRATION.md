# Name registration

The wallet does not register ZNS names. A Send row for a name nobody holds says "Names are registered at zcashnames.com." in plain text. The line has no link and sends no request. The address `zcashnames.com` is the homepage set on the `zcashme/ZNS` GitHub repository.

The sources below were read through the GitHub API on 20 Dec 2026. Nothing from them was installed or run.

## The registration format, from the ZNS sources

`zcashme/zns-resolver` at `b5a1ccb` holds the TypeScript SDK that npm publishes as `zcashname-sdk` 0.19.0. The npm registry entry names this repository and a `zcash.me` maintainer.

- The memo of a registration is `ZNS:claim:<term>:<name>:<ua>`, with `<term>` either `forever` or a number of years such as `1y`. A protected name puts a six-digit access code in front of the term. The memo carries no signature (`sdk/typescript/src/zns.ts` lines 101 to 105, and `buildClaimMemo` in lines 265 to 282).
- `ZNS_NETWORKS` (`sdk/typescript/src/zns.ts` lines 494 to 519) holds the registry viewing key and the treasury address of each network:
  - testnet treasury `utest1tquw9k9qlsphhf30tau2qh758vfvf7xkvjea3rlc5mj4cjscgzfzgjeafjnl7r8tvv0akq3v2ze5q0azf4lnd4vf7kusrfensdsrr7tsgruvuqk0dv0hepnrk0pzgz3fj0mxc0lr29yf65nkwvw74gzep4792rkqa769lxl0sua09s0r`
  - mainnet treasury `u1f68wxdxsrswjl04kcc397a9ljedg88rl8dgazrk8l9v8jx6t3gqsktvqyvmc3ypgf4pum03q4ftvy5s0fe803nrxm8kw6dgzlvnv83nv`
- The SDK README tells a wallet to send the memo with a payment to `ZNS_NETWORKS[network].treasuryAddress` (`sdk/typescript/README.md` line 103), and builds the payment as a ZIP-321 URI with `buildZip321Uri({ address, amount, memo })` (lines 176 to 192). The `ua` needs an Orchard receiver (lines 105 to 107).
- The SDK holds the dollar price table and leaves the ZEC amount to the caller (README lines 99 and 192). `verify()` leaves the treasury address unchecked (README line 56).

`zcashme/zns-mint` at `2f78eab` describes what the mint does with the payment (`README.md`):

- A registration is a shielded payment to the treasury whose memo is the request (lines 22 and 36 to 46). The mint records the name when it is free and the payment covers the price (lines 70 to 80).
- The price is in dollars by name length, from $18 a year for 10 or more characters, and forever costs four years. The mint converts it at the highest ZEC price of its last 120 price checks, at the rate in force when it first sees the payment (lines 109 to 126).
- A payment below the price, a name already held and a protected name without its code are refunded to the memo's address less a fee of 100,000 zatoshis. A wrong access code and a payment whose memo is not a request remain in the treasury (lines 128 to 130). The README gives no rule that returns an overpayment.

Another wallet fork reports registrations of test names on testnet with this format and the SDK's testnet treasury. Its transaction ids were not checked here.

## What this wallet ships

The wallet pins `zcashname-sdk` 0.12.0. That version has a different CLAIM helper. `prepareClaim` in `dist/zns.js` (lines 436 to 451) and its `complete` build `ZNS:CLAIM:<name>:<ua>:<sig>` with an Ed25519 signature, and `NETWORKS` (lines 10 to 19) holds a registry address per network. The indexer `zcashme/ZNS` at `40808b9` (30 Jul 2026) verifies that signature against an operator admin key (`src/main.rs` lines 87 and 121 to 127). The 0.19.0 SDK source has no `prepareClaim` and no `CLAIM:` memo. The earlier reading of this page, that a registration needs the operator's signature, is out of date.

The wallet uses 0.12.0 for lookups only and builds no registration from it.

## What remains unconfirmed

| Item | What is known | What is not |
| --- | --- | --- |
| The treasury address | Published in the ZNS SDK source for both networks | That it belongs to the key the mint keeps in its trusted execution environment. `verify()` does not check it, and the live `status` answer was not read for this page |
| The live indexer accepts the format | The SDK and the mint README describe it | A registration made and seen by this project. The other wallet's testnet transactions were not verified here |
| The amount to pay | The dollar table, in the SDK and the mint README | The ZEC amount. The mint's rate is the highest of its own last 120 checks, which a wallet cannot read, and a wallet needs a margin over it |
| Protected names | A protected name paid for without its code is refunded less the fee | How a wallet can tell a protected name before paying |
| Refunds | 100,000 zatoshis are withheld from each refund | A refund seen by this project |

## Why the wallet does not build a paying flow

A ZIP-321 request to the treasury could open in the normal Send screen. The wallet does not build one, for these reasons:

- The memo can be edited on Send. The memo field takes typing, and the reply-address option adds the wallet's address to the end of the memo (`Utils.buildMemo` in `app/utils/Utils.ts`). By the mint README, a payment whose memo is not a request remains in the treasury.
- Nothing in the wallet follows a payment to the treasury until the name appears in the registry, or tells a refund apart.
- Nothing stops a second payment for the same name while the first is unanswered.
- The fiat price is fetched only for a remote mainnet server (`app/price/fiatQuote.ts` line 46), and the mint's rate is unknown to the wallet on either network.

Each of these can cost the user money with no way back. A registration feature needs a request the user cannot change after review, a saved record of each request, and a state that only the registry turns into "registered".
