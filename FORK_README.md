# Zingo × Zcash Name Service: profile check before payment (work in progress)

Status: **started**. Nothing below is implemented yet; this file is updated as work lands.

## Goal
When a user sends to a Zcash name (for example `alice.zec`), show the recipient's public profile and verification status before the payment is confirmed, using the ZNS resolver and the Zcash.me profile API. If the name does not resolve, or the profile cannot be verified, say so plainly and let the user decide.

## Plan
1. Resolve the name through the ZNS JSON-RPC resolver (testnet: `https://light.zcash.me/zns-testnet`; methods `resolve`, `reverse_lookup`).
2. Fetch the profile and verification status from the Zcash.me API.
3. Show it on the payment confirmation screen.
4. Tests with recorded responses; works offline with a clear message when the services are down.

## Status log
| Date | What | State |
|---|---|---|
| 18.12.2026 | Repository prepared from `zingolabs/zingo-mobile` (branch `dev`, MIT) | done |

## Author and tools
One author (Begzat Amangeldi). Code is written with an AI coding assistant (Claude Code) under the author's direction; commits from a second computer are signed "Wayne (laptop)".

Upstream: https://github.com/zingolabs/zingo-mobile (MIT). This repository is an independent fork for a hackathon entry and is not endorsed by Zingo Labs.
