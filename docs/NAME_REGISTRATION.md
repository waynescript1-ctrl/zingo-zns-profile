# Name registration

Receive has a Get a name button under the address card on mainnet and testnet. It opens a sheet that buys a ZNS name for the address on the card, renews a name the wallet holds, and points a held name at another address of the wallet. Each payment opens on the normal Send screen, and the user confirms it there.

The request formats and the sheet are covered by Jest tests. On 20 Dec 2026 three names were registered on testnet from the wallet on the Android emulator ([the run](#the-run-on-20-dec-2026)). No name was registered on mainnet, and renewal and moving a name were not run.

## Where the formats come from

The sources were read through the GitHub API on 20 Dec 2026. Nothing from them was installed or run.

`zcashme/zns-resolver` at `b5a1ccb` holds the TypeScript SDK that npm publishes as `zcashname-sdk` 0.19.0.

- A registration memo is `ZNS:claim:<term>:<name>:<ua>`, with `<term>` either `forever` or a number of years such as `1y` (`sdk/typescript/src/zns.ts` lines 102 to 116 and `buildClaimMemo` in lines 265 to 282).
- An update is `ZNS:update:<term or none>:<name>:<ua>`. The mint answers it with `ZNS:otp:<code>:<name>:update:<ua>` to the address the name points at now, and the wallet sends that text back to the treasury (`buildUpdateMemo` and `buildOtpMemo`, lines 284 to 370).
- `ZNS_NETWORKS` (lines 490 to 519) holds the registry viewing key and the treasury of each network.
- A name has 1 to 63 lower-case letters and digits. The request address is a unified address with an Orchard receiver, checked by length and bech32m checksum (lines 78 to 100).
- `buildZip321Uri` (lines 421 to 457) writes the payment as `zcash:<treasury>?amount=<ZEC>&memo=<base64url>`.

`zcashme/zns-mint` at `2f78eab` charges and records:

- The price is in dollars by name length, from $18 a year for 10 or more characters. Forever costs four years (`README.md`, Payment).
- The mint converts at `ceil(1e8 / price)` zatoshis per dollar, with the highest ZEC price of its last 120 checks across nine exchanges (`mint/src/treasury/pricing.rs`). The testnet mint uses the same mainnet ZEC price for TAZ.
- An update opens with a challenge fee of 100,000 zatoshis. The challenge stays open for 1,800 seconds and allows 6 attempts (`mint/src/treasury/otp.rs` lines 22 and 24). A reply for added years pays the price of the term. For an address-only update the mint keeps up to 100,000 zatoshis of the reply and refunds the rest (`mint/src/main.rs` lines 595 to 697).
- A registration that pays too little, or names a held name, comes back less 100,000 zatoshis. A payment whose memo is no request stays in the treasury.

## Testnet ZNS

Testnet ZNS runs. On 20 Dec 2026 `status` at `https://light.zcash.me/zns-testnet` answered with `synced: true` at height 4,765,041, the viewing key of SDK 0.19.0, and `treasury_address` equal to the SDK's testnet treasury. `events` listed 34 events, the latest a registration at height 4,764,759. `list_names` counted 27 names.

## What the wallet does

The wallet keeps SDK 0.12 for lookups. `app/uris/znsRegister.ts` writes the 0.19.0 formats, with the treasuries and viewing keys copied from `ZNS_NETWORKS`. The tests compare each memo byte for byte with the vectors in the SDK's `test/memo.test.ts` and the payment request with the output of `buildZip321Uri`.

1. The sheet reads the typed name. It drops `.zec` or `.zcash`, lower-cases it, and refuses other characters, more than 62 characters, and a name that starts like an address. Send reads names up to 62 characters, which is one less than the protocol.
2. It asks the indexer for `status` and compares the viewing key and the treasury with the pinned ones. A different registry stops the purchase. Then it looks the name up fresh on the route Private lookups picks, as Send does before a payment. With Match names locally on, the lookup uses the downloaded registry.
3. A free name shows its dollar price and a ZEC amount 3% over the mint's conversion at the ZEC price the wallet has. On testnet, where the wallet fetches no price, the sheet asks CoinGecko and Coinbase over Nym. Mainnet shows a warning that the payment uses real ZEC.
4. Continue to Send fills Send with the treasury, the amount and the memo. Send names the request under the address. Send refuses the payment when the memo differs from the request, when the reply address is on, or when the treasury belongs to the other network.
5. The sheet reads the wallet's history for payments to the treasury. A paid registration that the registry does not show yet blocks a second payment for the name. After a block, the sheet looks each paid name up. A name that points at the request address reads "is yours" and goes into Contacts as an own entry with the name.
6. For a name the wallet holds, Renew pays the challenge fee with `ZNS:update:1y`, and Point it here pays it with the address on the card. A challenge that arrives in the last 30 minutes shows Send the code back. The reply pays the quoted price of a renewal, or 10,000 zatoshis for an address change.

## What remains unchecked

| Item | State |
| --- | --- |
| A registration paid from this wallet | Done on testnet for three names on 20 Dec 2026 (below). Not done on mainnet |
| Renew and Point it here (steps 6 and 7) | Not run on either network |
| A challenge note in Zingo's history | The mint sends it with a value of 0 (`CHALLENGE_RELAY_VALUE`). Whether zingolib lists a zero-value note with its memo was not tested |
| The mint's rate | The wallet's price source differs from the mint's nine exchanges. The 3% margin covers a small difference. A refund for a short payment costs 0.001 ZEC |
| The treasury key | The pinned treasury matches the SDK and the live `status`. Both come from the same operator |
| An indexer that lies about the holder | The sheet trusts the indexer for "free" and "yours". A false "free" costs the refund fee. A false "yours" saves a wrong contact |
| Protected names | The sheet sends no access code. The mint refunds such a payment less the fee |

## Four names on testnet from the emulator

The steps buy four names and renew and move one of them, eight transactions from the wallet. The emulator needs an APK built from `pc/name-register` and a testnet wallet with an Orchard address.

TAZ needed, at a ZEC price of $669 on 20 Dec 2026: each name of 10 or more characters for 1 year costs 18 × 149,477 = 2,690,586 zatoshis, and the wallet pays 2,771,304 (0.0277 TAZ) with its margin. Four names cost 0.111 TAZ, the renewal 0.001 + 0.0277, the move 0.001 + 0.0001, and eight fees about 0.0012. The total is about 0.142 TAZ. Send 0.25 TAZ to the wallet's Orchard address to cover a drop in the ZEC price.

1. Settings, server: a testnet lightwalletd. Wait for the sync and for 0.25 TAZ to be spendable.
2. Receive, the Orchard address card, Get a name. Type a name of 10 or more characters, such as `zingobuy` plus a date and a letter. 1 year. Check name. The card says the name is free and shows the price.
3. Continue to Send. Send shows "Registers … with the ZNS mint." Leave the memo and the amount. Review, Confirm. Write down the txid.
4. Repeat steps 2 and 3 for three more names. Each needs a new name. The sheet refuses a name it already paid for.
5. After 1 to 3 blocks open Get a name again. Under Your name requests each name should read "is yours. It is saved in Contacts." Check Contacts.
6. On the first name, Renew 1 year. Confirm on Send (0.001 TAZ). Within 30 minutes of the block, the sheet should show "The mint sent a code". Send the code back. Confirm on Send (about 0.0277 TAZ).
7. Receive, "+", a new address. On its card open Get a name. On the second name, Point it here. Confirm on Send. Send the code back when it arrives (0.0001 TAZ).
8. Check each name on Send by typing it. The second name should show the new address.

Record the eight txids, the screens, and the heights from `events` at `https://light.zcash.me/zns-testnet` for each name. If step 6 shows no code within 30 minutes, the challenge note did not reach the history. Report it, and the renewal stops there.

## The run on 20 Dec 2026

Testnet Wallet 2 (`utest10d82…63c578`) on the Android emulator bought names through Receive, Get a name and Send through NYM, as in steps 2 and 3. After the first one the sheet said "pavlodarzec2012.zec is yours. It is saved in Contacts." The wallet payment ids were written down only by their first and last characters. The claim txids and heights come from `events` at `https://light.zcash.me/zns-testnet`. The APK the emulator ran is not recorded here.

| Name | Wallet payment | Claim txid (indexer) | Height |
| --- | --- | --- | --- |
| `pavlodarzec2012.zec` | `e97a9f…b9ca18`, 12:09, 0.02774678 TAZ | `bdf64e68cd4fb43a1cef9c72fc462bcec21fca75b0e25bf457b00f4027a38372` | 4,765,517 |
| `tengecashier2012.zec` | `b1ce78…fdab7d`, 12:13, 0.02772435 TAZ | `e857f5f28eed68a2791403e5cbf766bedc872185b2afc8ec09a0521f498d9c12` | 4,765,523 |
| `almatyshop2012.zec` | `e16914…50cf52`, 12:25, 0.02773807 TAZ | `acedc6dc043c77bb6b21beaaace3445df3cd4a1a30e3537c82bdfd4d02056d22` | 4,765,549 |

The first try, `zingokazakh2012.zec`, failed over Nym with a transport timeout, and no funds left the wallet. History kept the send as Failed, and step 5 counted it as a paid request: the sheet refused the name with "waiting for a block". Commit `db246dd` skips failed sends there, and `a3f8b43` holds its test. Steps 4 to 8 beyond these three names, the renewal and the move were not run.

The same day a direct `resolve` of `pavlodarzec2012` and a reverse `resolve` of `utest10d826…6g63c578` were sent to the testnet indexer from a laptop over clearnet, not over Nym. The reverse answer listed the three names above.
