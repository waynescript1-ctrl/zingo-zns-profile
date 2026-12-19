# Name registration

The wallet does not register ZNS names. A Send row for a name nobody holds says "Names are registered at zcashnames.com." in plain text. The line has no link and sends no request. The address `zcashnames.com` is the homepage set on the `zcashme/ZNS` GitHub repository.

The sources below were read on 19 Dec 2026: the SDK in `node_modules`, and the two repositories through the GitHub API.

## The SDK, zcashname-sdk 0.12.0

`dist/zns.js` has a helper for the CLAIM action. `prepareClaim(name, address, cost)` (lines 436 to 451) returns the payload `CLAIM:<name>:<ua>`. Its `complete(signature)` returns the memo `ZNS:CLAIM:<name>:<ua>:<sig>` and a ZIP-321 URI built by `buildZcashUri` (lines 618 to 628): `zcash:<registryAddress>?amount=<ZEC>&memo=<base64url memo>`. `NETWORKS` (lines 10 to 19) holds one registry address for testnet and one for mainnet. `claimCost(nameLength, pricing)` (lines 403 to 407) picks the price tier by name length from `status().pricing`.

`<sig>` is a base64 Ed25519 signature of the payload. `complete` takes the signature alone, with no public key (`dist/zns.d.ts`, lines 113 to 118).

The SDK README differs from the code. It calls `prepareClaim` with four arguments, the registry address among them (README lines 40 and 64), and shows a memo that ends in a public key (line 252).

## The indexer, zcashme/ZNS at 40808b9 (30 Jul 2026)

`src/memo.rs`, `parse_claim` (lines 156 to 167), reads `ZNS:CLAIM:<name>:<ua>:<sig>` with no public key field. `src/main.rs` checks every action with `verify_and_authorize` (lines 87 and 121 to 127), which verifies the signature against the one admin key in the indexer's configuration. A CLAIM that passes is recorded when the name is free and the note pays at least the price tier (lines 198 to 221). `src/registry.rs`, `lookup_claim_cost` (lines 391 to 407), multiplies the stored tier by 10,000.

The ZNS README describes more than this code does. It lists an optional `[:<user_pubkey>]` on each memo (lines 52 and 60) and says a user can register a name with their own key and "no admin involvement" (lines 260 to 275), through a package `zns-sdk` with `claimPayload` and `buildClaimMemo`. zcashname-sdk 0.12.0 has neither function. The branches `feat/non-custodian-marketplace` and `two-tx-non-custodial-sales` and the deployed indexer were not checked.

By the master code, a CLAIM needs a signature by the registry operator's admin key. A wallet holds no such key.

## The mint, zcashme/zns-mint at 2f78eab (19 Dec 2026)

The mint README describes another protocol. A registration is a shielded payment to the mint's treasury with the memo `ZNS:claim:<term>:<name>:<address>`, where the term is `forever` or a number of years, and it needs no signature. Prices are in dollars by name length (README lines 109 to 124, `mint/src/treasury/pricing.rs` lines 216 to 219). The treasury address comes from a seed sealed inside the mint's trusted execution environment, and neither the README nor `mint/src/treasury.rs` publishes it. `mint/src/treasury.rs` (lines 80 to 82) holds the vault addresses that the mint sweeps to. The README names no mainnet or testnet deployment. On 19 Dec 2026 the `status` method of the live indexers at `light.zcash.me/zns-testnet` and `/zns-mainnet` returned a `treasury_address` field (testnet `utest1tquw9k9q…`, mainnet `u1f68wxdxsrswj…`). That address was not cross-checked with the mint's code.

## What the wallet would need to register names safely

| Needed | What exists on 19 Dec 2026 | What is missing |
| --- | --- | --- |
| The address a registration pays, published in code or in a signed release | `NETWORKS` in zcashname-sdk 0.12.0 (`dist/zns.js` lines 10 to 19) holds a registry address per network for the CLAIM action. The mint derives its treasury address from a seed sealed in its trusted execution environment, and neither its README nor `mint/src/treasury.rs` publishes it. The live `status` returns a `treasury_address` | A published source that ties the live `treasury_address` to the mint's code or to a signed release |
| A registration format that the live indexer accepts without an operator key | Indexer master `40808b9` verifies every CLAIM against the admin key (`src/main.rs` lines 87 and 121 to 127). The ZNS README describes a user key with no admin (lines 260 to 275). The mint README describes `ZNS:claim:<term>:<name>:<address>` with no signature | A statement of which format the deployed indexers accept |
| A testnet deployment to test against | `light.zcash.me/zns-testnet` answers `status` and `resolve` | A statement that this deployment runs the same registration rules as mainnet, and a documented way to register a test name on it |

## Why the wallet does not register names

A CLAIM the wallet could build from the SDK is accepted only with the operator's signature, and the wallet cannot get one. A mint payment would go to an address that the published code does not state. A payment built on either would send money on terms the wallet cannot check.
