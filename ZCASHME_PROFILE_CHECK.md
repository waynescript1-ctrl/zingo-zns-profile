# Zcash.me profile check before a payment to a ZNS name

Branch `zcashme-profile-check` of [zingolabs/zingo-mobile](https://github.com/zingolabs/zingo-mobile), based on `dev` at `93dc58a`.

## What it does

Zingo already resolves `alice.zcash` / `alice.zec` through the Zcash Name Service and resolves the name again right before the review screen. This branch adds one more line of evidence to that review: the Zcash.me profile that holds the same username.

On mainnet, when the payment goes to a ZNS name, the review screen shows one of four notes:

| Outcome | What the review shows |
|---|---|
| The profile holds the payment address and Zcash.me verified it | Info note: "Zcash.me: Alice (@alice) verified this address", with up to four profile links (platform and handle, as text) |
| The profile holds the payment address, unverified | Info note: the profile lists this address, Zcash.me has no verification for it yet |
| The profile holds another address | Warning: Zcash.me and ZNS are two registries and the name may belong to two people; the payment goes to the ZNS address |
| Zcash.me did not answer in 5 s | Muted caption under the details |

![The four notes, top to bottom: verified, unverified, another address, no answer](docs/zcashme-check/all-four.png)

The images are the real `ZcashMeNote` component rendered by the repository's web Storybook (`yarn storybook:web`, story *Send/Zcash.me note*) at 390 px width, with sample profile data. They are not captures from a device.

A name with no Zcash.me profile shows nothing. The payment itself is unchanged: it goes to the address the ZNS recheck returned, whatever Zcash.me says. The note helps a person notice that `alice.zcash` might not be the Alice they know from Zcash.me.

## How

- `app/uris/zcashMeProfile.ts`: `lookupZcashMe(username)` calls `GET https://zcash.me/api/lookup/<username>` (the endpoint Cake Wallet uses), with a 5 s abort. It never throws. `parseZcashMeProfile` keeps `address`, `address_verified` (only a literal `true` counts), `last_verified_at`, `display_name` and at most four `https://` links. `zcashMeCheckFor` compares the profile address with the payment address.
- `screens/Send/Send.tsx`: on mainnet, the lookup starts together with the existing ZNS recheck when the user typed a name, and uses the name the recheck found when the contact was matched by address. The result goes to the Confirm route as `zcashMe`.
- `screens/Confirm/components/ZcashMeNote.tsx`: renders the note with the existing `Banner` and `Text` components.
- Copy in `en`, `ru`, `es`, `pt`, `tr`.

The response fields were checked against the live API on 2026-12-18 (`/api/lookup/zcash` → 200 with `address`, `address_verified`, `last_verified_at`, `links`; an unknown name → 404).

## Privacy and security

- The request carries the bare username. The address, the amount and the memo stay on the device. The request goes over clearnet, the same trade-off Zingo already takes for the ZNS indexer, and it reveals to zcash.me that this IP is about to pay that name.
- Only names matching `^[a-z0-9_-]{1,62}$` are sent. A name like `a/b` or `../x` never leaves the device.
- Profile links are shown as text and are not tappable. Only `https://` links are kept. The profile image URL is ignored, which avoids a second request to a third host.
- Mainnet only. Zcash.me profiles hold mainnet addresses, so on testnet the comparison would always say "another address".

## Tests

```
npx jest                       # 338 suites, 2412 tests pass
npx tsc --noEmit               # clean
npx eslint .                   # 0 errors (14 warnings, all in files this branch does not touch)
```

New tests:

- `__tests__/zcashMeProfile.unit.test.ts`: the request URL, parsing, 404 / 500 / thrown fetch / malformed body, unsafe names never sent, link filtering, the verified flag, the four outcomes.
- `__tests__/Confirm.zcashMe.unit.tsx`: the review shows each note and shows nothing without a profile.
- `__tests__/Send.znsCheck.unit.tsx`: the lookup runs for a ZNS payment on mainnet and is skipped without a name. The existing tests now stub the lookup.

## Limits

- Not yet run on a device or emulator. The checks above are unit tests with a mocked network, plus one live call to the API from a shell.
- The Maestro flows in `.maestro/` were not updated.
- The `es`, `pt` and `tr` copy was written without a native speaker review.
- A Zcash.me username and a ZNS name are matched by exact text. Zcash.me's `zns_active` field is not used, because its meaning is not documented on the pages read.

## Use of AI

The code, tests and this document were written with Claude Code (Anthropic) under the direction of the project's single author.
