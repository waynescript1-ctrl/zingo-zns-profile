# Identity from payments and names

Three modules in `app/uris/` cover log in by payment, a memo inbox filter, and the standing of a ZNS name. Each is TypeScript logic with Jest tests. No screen calls them yet, and no live service speaks the login memo format. The tables below say which fact comes from the chain and which from the phone.

| Module | Tests | Status |
| --- | --- | --- |
| [`payLogin.ts`](../app/uris/payLogin.ts) | [`payLogin.unit.test.ts`](../__tests__/payLogin.unit.test.ts) | Logic and a reference verifier. Never run against a live service or on a device |
| [`inboxFilter.ts`](../app/uris/inboxFilter.ts) | [`inboxFilter.unit.test.ts`](../__tests__/inboxFilter.unit.test.ts) | Rules and tests. History does not use it yet |
| [`nameStanding.ts`](../app/uris/nameStanding.ts) | [`nameStanding.unit.test.ts`](../__tests__/nameStanding.unit.test.ts) | Rules and tests. The review does not show it yet |

## Log in by payment

A memo line carries the login: `ZLOGIN1 <kind> <service> <nonce> <expiry> [name]`. The nonce is 16 random bytes in hex. The expiry is in Unix seconds, at most 600 s ahead. Zingo appends "Reply to:" and an address to a memo, and the parser reads only the first line.

To log in a name holder, the service resolves `alice.zcash` and pays that address a small amount with a `challenge` memo. Only a holder of the address's viewing key can read it. The wallet answers a live challenge for its own name with a ZIP 321 request that pays the `response` memo back to the service. The wallet refuses an answer above 0.001 ZEC. The service reads the response with the viewing key of its own address and logs in `alice`.

Pay to enter is one payment. The service shows a ZIP 321 request with an `enter` memo, and the payer gets the session the nonce names.

The reference verifier in the same file issues single-use nonces and checks each decrypted note. It refuses a reused nonce, a reused txid, a note after the stored expiry, a payment under the minimum, another service, another name, and a challenge echoed back as a response. The expiry the service stored counts, and the one in the memo is ignored.

| Fact | Where it comes from |
| --- | --- |
| The address of `alice.zcash` | The ZNS indexer, as for Send |
| The challenge reached that address | The chain. The service paid it |
| The person read the challenge | The chain. The response memo holds the nonce, and only a viewing key of the name's address decrypts the challenge |
| The response was paid | The chain, read by the service's viewing key |
| Nonce, expiry and replay state | The service's memory |

Limits. The proof is control of a viewing key of the name's address, and a leaked viewing key passes. The response travels as a shielded payment, and the service learns no sender address. Each login costs the name holder one payment and its fee, and costs the service one.

## Memo inbox filter

A shielded memo has no sender, and any sender can write any name into it. `sortMemo` puts a memo in the inbox when it paid at least the minimum, or when its reply-to address equals the address the user saved for a ZNS name. It filters a memo with hidden characters or a look-alike name whatever it paid. It filters a memo that mentions a saved name with another reply-to address, or with none. Every input is local: the memo, the amount, and the name to address pairs the caller passes in. The filter makes no network request.

## Name standing and membership

`nameStanding` reads the facts the wallet already has about a name and tags each with its source.

| Fact | Source |
| --- | --- |
| Registration txid and height | The ZNS indexer. The wallet fetches no transaction to confirm it |
| Age in days and the tier (day, week, month, year) | The registration height against the wallet's chain tip from lightwalletd |
| Paid before, the count | This phone's records of sends to the name |
| Holder changed | This phone. The name was paid at another address before |
| Zcash.me verified the address | Zcash.me |

`membershipOf` checks a group rule against the current registration, such as "registered at or below height H" or "at least N blocks old". A sold or re-registered name gets a new height and drops out of an early-member rule. The name's age is public on the indexer, and the standing reveals nothing the indexer does not already publish.
