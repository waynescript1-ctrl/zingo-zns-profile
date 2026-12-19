# Bugs found in upstream Zingo

Defects in the code this fork starts from, upstream commit
[`93dc58a`](https://github.com/zingolabs/zingo-mobile/commit/93dc58abb778860cd6a7ed445042fa42e44ad86f),
in the parts a payment to a name or a `zcash:` request goes through. Each row
has a Jest test in `__tests__/upstreamBugs.unit.test.ts` that fails on the
upstream file and passes on this branch.

The ZIP 321 rules quoted below are from [ZIP 321](https://zips.z.cash/zip-0321).

| Symptom | Upstream file:line at `93dc58a` | Our fix | Test (`upstreamBugs.unit.test.ts` ›) | How to see it in the app |
| --- | --- | --- | --- | --- |
| A request that sets `amount` twice fills the first amount and shows no error. ZIP 321: "There MUST NOT be more than one occurrence of a given parameter". | `app/uris/parseZcashURI.ts:49` (`url-parse` keeps the first value and the duplicate check at `:150` never sees the second) | `a2ca23a` | ZIP 321 payment requests › …rejects the URI when it sets the amount twice | Paste `zcash:<u1 address>?amount=1&amount=50` into To. Upstream: amount 1. Ours: "Duplicate parameter". |
| A value with a broken percent escape is dropped and the rest of the request is filled. | `app/uris/parseZcashURI.ts:49` | `a2ca23a` | …rejects the URI when a value holds a broken percent escape | Paste `zcash:<u1 address>?amount=%ZZ`. Upstream: the address fills, the amount stays empty. Ours: "Didn't understand parameter value". |
| A memo in standard base64 loses its `+`: `memo=Pj4+` (`>>>`) fills the memo `>>`. ZIP 321: memos are base64url, and parsers "MUST NOT accept the characters `+`, `/`, and `=`". | `app/uris/parseZcashURI.ts:49` (`+` read as a space), `:134` (the decoder skips the space) | `a2ca23a` | …rejects a memo in standard base64 when it holds a plus sign | Paste `zcash:<u1 address>?memo=Pj4+`. Upstream: memo `>>`. Ours: "Couldn't parse (base64) Pj4+". |
| A memo one byte over the 511-byte limit passes when a letter takes two bytes: the parser counts UTF-16 letters. Send then marks the memo as too long. | `app/uris/parseZcashURI.ts:136` | `a2ca23a` | …rejects a memo one byte over the 511-byte limit | Paste the output of `node -e "console.log('zcash:<u1 address>?memo='+Buffer.from('a'.repeat(510)+'é').toString('base64url'))"`. Upstream: the memo fills and its counter reads 512 / 511 bytes. Ours: "Memo too long in parameter". |
| A memo on a transparent address passes the parser, and Send erases it without a message. ZIP 321: the URI is invalid if the address "does not permit" a memo. | `app/uris/parseZcashURI.ts:117`, `screens/Send/Send.tsx:710` | `a2ca23a` | …rejects the URI when it puts a memo on a transparent address | Paste `zcash:<t1 address>?amount=1&memo=aW52b2ljZSA0Mg` (`invoice 42`). Upstream: address and amount fill, no memo, no message. Ours: "This request puts a memo on a transparent address…". |
| `amount.01`, `amount.0`, `amount.x` and `amount.10000` are read as the amount of the first payment. ZIP 321: an index is 1 to 4 digits with no leading zero. | `app/uris/parseZcashURI.ts:84` (`parseInt(...) \|\| 0`) | `a2ca23a` | …rejects the parameter amount.01 (and .0, .x, .10000) | Paste `zcash:<u1 address>?amount.01=5`. Upstream: amount 5. Ours: "was not understood as a valid parameter". |
| A request for one payment written with index 1 (`address.1`, `amount.1`) is refused as a request for several payments. ZIP 321: indexes "need not be sequential". | `app/uris/parseZcashURI.ts:69` (an empty first payment is always added), `:166` | `a2ca23a` | …accepts one payment that uses index 1 | Paste `zcash:?address.1=<u1 address>&amount.1=0.25`. Upstream: "This request pays several addresses". Ours: address and 0.25 fill. |
| A ZNS answer with a testnet address, a number or plain text comes back as a found name. For a name saved in the address book, the review before a payment puts that value in place of the recipient. | `app/uris/resolveZnsName.ts:104`, `screens/Send/Send.tsx:1049` | `1f8d646` | ZNS answers › …a mainnet lookup fails when the indexer answers with a testnet address (and a number, plain text) | The test is the demonstration, since this needs an indexer that sends a bad answer: run it on the upstream file (below) and see `ok: true, address: "utest1…"` on a mainnet wallet. |
| A pasted name with a closing full stop (`maria.zec.`), a zero-width space or an ideographic full stop (`maria。zec`) is no name: To marks it as an invalid address. | `app/uris/znsName.ts:22`, `screens/Send/Send.tsx:220` | `e2ec5a9` | Pasted names › …a name with a closing full stop reads as the name (and the other two) | Paste `maria.zec.` into To. Upstream: invalid address mark. Ours: the name row looks up `maria.zec`. |

`<u1 address>` and `<t1 address>` stand for any valid mainnet address of that
kind. The steps follow the code path of the To field, which hands any text
with a `:` to the parser. They were not recorded on a device.

## Run the tests against upstream

```sh
for f in parseZcashURI resolveZnsName znsName; do
  git show 93dc58a:app/uris/$f.ts > app/uris/$f.ts
done
npx jest __tests__/upstreamBugs.unit.test.ts   # 16 failed, 1 passed
git checkout -- app/uris
npx jest __tests__/upstreamBugs.unit.test.ts   # 17 passed
```

The one test that passes on upstream checks that a correct base64url memo
still fills.

Upstream also refuses a request with an unknown parameter that does not start
with `req-` (`app/uris/parseZcashURI.ts:160`). ZIP 321 says such a parameter
"SHOULD be ignored". The upstream tests pin the refusal, and this fork keeps it.
