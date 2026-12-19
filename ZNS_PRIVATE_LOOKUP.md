# Private ZNS name lookup

## What changed

`app/uris/resolveZnsName.ts` used to call `resolveName(name)` from
zcashname-sdk 0.12.0. That sent the JSON-RPC request `resolve {query: name}`
to the ZNS indexer each time the Send screen or `ContactSheet` settled on a
typed name.

The resolver now downloads the whole registry with
`listAllRegistrations(limit, offset)`, which sends `resolve {query: "",
limit, offset}`. It builds a map of name to address and looks the typed name
up in that map on the device.

The public API is unchanged. `resolveZnsName` returns the same
`ZnsResolution` type and never throws. It keeps the 5 s deadline, the
5-minute cache and the `fresh` option. Regtest resolves as
`unsupported-chain`. A name the protocol would refuse resolves as
`not-found` with no request.

The cache now holds one registry per network, in memory only. It is never
written to disk. Every lookup that starts while a download is in flight
waits on that download, `fresh` ones included. A plain lookup takes a
registry downloaded within five minutes. `fresh: true`, which
`recheckZnsContact` and Check my name set, takes one downloaded within the
last 60 s and downloads it again when it is older. Typing a name and
opening the review a few seconds later make one download. A failed or late
download goes uncached, and the next lookup tries again.

## Privacy before and after

Before the change, the indexer received every name the user typed, together
with the user's IP address. It learned which name this IP was about to pay.

After the change, the indexer receives requests for pages of the full list.
It learns that this IP downloaded the list, and the typed name stays on the
device. The request still goes over clearnet, outside the mixnet. The
indexer can see when the wallet downloads the list. Downloads happen on the
first lookup, after the 5-minute cache runs out, and before a payment to a
saved name or a Check my name when the registry is 60 s old or older.

## The page cap

The resolver asks for 500 names per page, the SDK maximum, and stops when a
page comes back shorter than 500. It gives up after 40 pages, which is
20 000 names. A registry that fills all 40 pages resolves as `network`. The
resolver has no fallback that sends the name. Privacy wins over
availability here, and the module header says the same. A registry of
exactly 20 000 names also hits the cap, because the resolver needs a short
page to know it reached the end.

## Expiry

Expired names resolve like live ones. The old code mirrored `resolveName`,
and the SDK applies no expiry check in `resolveName`. Neither the SDK types
nor its README mention dropping expired names. The indexer leaves released
names out of the list. On 2026-12-18 no mainnet name had an `expires_at` in
the past.

## Bandwidth

On 2026-12-18 the mainnet indexer at `https://main.zcashnames.com` held 439
names, which fit in one page. One request with `limit` 500 and `offset` 0
returned 140 500 bytes, measured with `curl -s ... | wc -c`. Testnet held 11
names in an earlier check that day, which this change did not repeat. The download size grows with the registry,
about 320 bytes per name at today's sizes.

## Tests

`__tests__/resolveZnsName.unit.test.ts` drives `listAllRegistrations`
through the SDK auto-mock in `__mocks__/zcashname-sdk.js`. The mock now
answers an empty registry by default. The resolver tests cover the existing
behaviour and these new cases.

- The name never reaches the indexer. `resolveName` is never called, and
  `listAllRegistrations` gets only `(500, 0)`.
- Paging stops on a short page.
- 40 full pages resolve as `network`.
- Two concurrent lookups share one download.
- `fresh` reuses a registry under 60 s old and downloads again at 60 s, where it sees a changed address.
- Concurrent plain and `fresh` lookups share one download, and a plain lookup reads the registry a `fresh` one downloaded.
- A failed download is retried on the next lookup.
- A download that outlasts 5 s resolves as `network`.
- The cache expires after five minutes.
- Mainnet and testnet keep separate registries.

The other ZNS tests (`Send.znsCheck`, `Confirm.znsCheck`,
`ContactSheet.znsAlias`, `AddressBook.ContactSheet`,
`zns.recheckContact`) mock `recheckZnsContact` or pass their own resolver.
None of them mocked `resolveName`, and all of them pass unchanged.

The checks on this branch, run on 2026-12-19:

```
npx jest                       # 375 suites, 2910 tests
npx tsc --noEmit               # clean
npx eslint .                   # 0 errors
```

## With the Zcash.me check

This branch also carries the Zcash.me check, the ZNS pins, the AQ1 memo
support, Check my name, the recipient name input rules, the Zcash.me line
in the address book and the Kazakh catalog (`ZCASHME_PROFILE_CHECK.md`).
Every ZNS resolution on it goes through `resolveZnsName`: the Send results
box, the recheck before a review, `ContactSheet` and Check my name. Each
one reads the downloaded registry. Send cleans a typed name with
`parseTypedName` before the lookup, and a name with letters from another
alphabet reaches no server and starts no download. A bare word that starts
like an address (`t1`, `t3`, `tm`, `tex`, `u1`, `utest`, `zs`,
`ztestsapling` and the regtest forms) is never read as a name, so an
address typed one character at a time starts no download either. The address book reads
its Zcash.me lines from the lookup cache and the send records, and Check
now asks zcash.me alone. The donor code search and the campaign totals in
History read the wallet's own memos and send no request.

The pin of a name holds a fingerprint of the address that the downloaded
registry gave when the user last paid it. The review compares that
fingerprint with the address the registry gives now.

The typed name reaches one server, zcash.me, for the review note, the
prefetch, Check my name and Check now in the address book. Settings → Check names on Zcash.me turns that
request off, and then the name stays on the device.
`__tests__/Send.privateLookup.unit.tsx` runs Send and Check my name against
the real resolver and the real Zcash.me lookup with stubbed transports. It
checks the requests that carry the name with the switch off and on, the pin
of a name whose registry address moved, and one download for two Check my
name runs within 60 s. It also types a pasted name with zero-width
characters, upper case and a closing dot, which resolves from the registry
with no request that carries it, and a name with a Cyrillic letter, which
starts no request at all. A unified, transparent, Sapling and TEX address
typed one character at a time, with pauses past the lookup delay once its
prefix is in, downloads no registry and reaches no server.
`__tests__/AddressBook.privateLookup.unit.tsx` opens the address book with
a ZNS contact and checks that opening it sends nothing, that Check now
sends the name to zcash.me alone, and that the switch off removes Check
now.
`__tests__/History.privateLookup.unit.tsx` types a donor code, picks a
campaign and clears it, with no fetch and no registry call.

## How it was tested

Every check above runs in jest against the zcashname-sdk mock, the real
resolver and the real Zcash.me lookup with stubbed transports. The download
size comes from one live `curl` against the mainnet indexer.

## Use of AI

The code, tests and this document were written with Claude Code (Anthropic)
under the direction of the project's single author.
