# Message signing

Challenge idea 6 asks name holders to sign messages and send verified memos with viewing-key signatures. This fork verifies the signatures a ZNS registry makes. The wallet signs nothing yet.

The code is `app/uris/znsRecordSignature.ts`, with 17 Jest tests in `__tests__/znsRecordSignature.unit.test.ts`. It runs on the phone, holds no key and makes no request. The module is not wired to a screen yet.

## What is verified

| Check | Signed or hashed text | Key | Function |
| --- | --- | --- | --- |
| The operator signature on a name record | `CLAIM:<name>:<ua>`, `BUY:<name>:<ua>`, `UPDATE:<name>:<ua>:<nonce>`, `DELIST:<name>:<nonce>`, `RELEASE:<name>:<nonce>` in UTF-8 | The registry operator's Ed25519 key, `admin_pubkey` in `status`, base64 | `checkRecordSignature` |
| The Merkle proof of a name record | BLAKE2b-256 leaf `ZNSv1:LEAF\0 name \0 address \0 nonce(u64 BE) action \0`, nodes `ZNSv1:NODE\0 left right` | None | `checkRecordProof` |
| The memo of a registration transaction | `ZNS:CLAIM:<name>:<ua>:<sig>`, the signature over `CLAIM:<name>:<ua>` | The operator key | `checkClaimMemo` |

The formats come from the indexer source, `zcashme/ZNS` at `40808b9` (`src/memo.rs` `signing_payload` and `verify_signature`, `src/merkle.rs`, `src/rpc.rs`). The registry's viewing key is public in `status`. Anyone can decrypt a registration transaction with it, for example in zcash-devtool, and pass the memo to `checkClaimMemo`.

A key from the same server that signed the record proves only that the record was not changed after signing. `checkRecordSignature` takes a pinned key, and a key that differs from it reads as `operatorKeyChanged`. A proof that matches its root shows the indexer committed to the name under that root. Another indexer at the same height must give the same root before the root can be trusted.

## How to verify

The tests use vectors made with zcashname-sdk 0.12.0 in Node. For the same record its `verifyRegistration` and `verifyProof` return true, and its `hashLeaf` gives the same leaf as `recordLeaf`. Run them with `npx jest __tests__/znsRecordSignature.unit.test.ts`.

## Limits

On 20 Dec 2026 the live indexers at `light.zcash.me/zns-mainnet` and `/zns-testnet` returned records with no `signature`, no `nonce` and no `proof`, also with `with_proof: true`. Their `status` returned no `admin_pubkey`. Every live record reads as `unsigned` today. The checks apply to an indexer that runs the `zcashme/ZNS` master code. The zns-mint memo `ZNS:claim:<term>:<name>:<address>` carries no signature and reads as `unsignedMintClaim`.

The wallet signs no message. Binding Layer 9.0.0 has no sign function, and zingolib at `7af3222` has none either. The viewing-key signature of the Viewing Key Signatures resource (appliedzcash.com/wishlist/signature-login) is a proposal with no spec: a Schnorr signature with the Orchard `ivk` over a base point `g_d`. It needs new Rust code in zingolib and a native rebuild. ZIP 304 covers Sapling only.
