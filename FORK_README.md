# Zingo × Zcash Name Service: profile check before payment

The entry is described in [ZCASHME_PROFILE_CHECK.md](ZCASHME_PROFILE_CHECK.md): what the review shows, screenshots, the video, privacy and tests. It is submitted to the Zingo × Zcash Name Service Challenge, category II Identity. The feature is covered by Jest, and its screens are rendered in the web Storybook. The latest full Jest run passes 473 suites and 4196 tests at `3f580df`. When this entry was written, the run at `c95273d` passed 442 suites and 3743 tests. Of those, 106 test files and 788 of the 2912 `it`/`test` call sites were added after upstream `93dc58a`, plus 52 call sites in upstream files. That is a static count from git by `scripts/count-own-tests.sh`, with `.each` tables counted once. Zingo on this branch also ships in Kazakh: every key of the English catalog, picked in Settings → Language.

![One memo format, one name client, three wallets: the donor pays from the Unstoppable fork with an AQ1 memo, a payer in Zingo pays a ZNS name after a Zcash.me profile check, the Ashyq Qor fund counts the gift by its public viewing key, and anyone audits with a watch-only wallet](docs/zcashme-check/pipeline.png)

This branch is one of three parts that share one memo format (`AQ1`) and one ZNS client: the [Ashyq Qor](https://github.com/waynescript1-ctrl/ashyq-qor) fund, the [Unstoppable fork](https://github.com/waynescript1-ctrl/unstoppable-kazakhstan), and this Zingo branch. With zip321-kit and Mor they make five separate projects by the same author, each submitted on its own ([docs/PIPELINE.md](docs/PIPELINE.md)).

## Goal
When a user sends to a Zcash name (for example `alice.zec`), show the recipient's public profile and verification status before the payment is confirmed, using the ZNS resolver and the Zcash.me profile API. If the name does not resolve, or the profile cannot be verified, say so plainly and let the user decide.

## Plan
1. Resolve the name through the ZNS JSON-RPC resolver. Zingo already did this, and re-resolves the name right before the review; the branch reuses it.
2. Fetch the profile and verification status from the Zcash.me API (`GET https://zcash.me/api/lookup/<username>`). Done in `app/uris/zcashMeProfile.ts`.
3. Show it on the payment confirmation screen. Done in `screens/Confirm/components/ZcashMeNote.tsx`, mainnet only (Zcash.me profiles hold mainnet addresses).
4. Tests with recorded responses, and a clear message when Zcash.me does not answer. Done: see Tests in [ZCASHME_PROFILE_CHECK.md](ZCASHME_PROFILE_CHECK.md#tests).

## Status log
| Date | What | State |
|---|---|---|
| 18.12.2026 | Repository prepared from `zingolabs/zingo-mobile` (branch `dev`, MIT) | done |
| 18.12.2026 | Zcash.me lookup module, review-screen note in 5 languages, Storybook story, tests | done |
| 18.12.2026 | ZNS address pins, AQ1 fund memos, Check my name, the Zcash.me switch, response hardening, prefetch, accessibility labels | done |
| 18.12.2026 | Video with en, kk and ru subtitles | done |
| 19.12.2026 | Pin on every completed payment, lookup cache cap, queued storage writes, documentation | done |
| 19.12.2026 | Kazakh catalog, recipient name input rules, Zcash.me outcome in the address book | done |
| 19.12.2026 | Donor code search in History with 46 vectors shared with the Android fork, campaign totals | done |
| 19.12.2026 | Review fixes: the address prefix rule for typed names, the campaign chip label, Check now on two contacts at once, one read of each fund tag per transfer | done |
| 19–20.12.2026 | Private lookups over Nym, names in History, the name in a QR label, Public Wi-Fi mode, Only checked recipients, What was checked with the check report, address words, Request with my name | done |

## Upstream branches
Both branches start from `dev` at `93dc58a`.

- [`pr/zcashme-check`](https://github.com/waynescript1-ctrl/zingo-zns-profile/tree/pr/zcashme-check): the code of this branch in one commit per area, with [a PR description](https://github.com/waynescript1-ctrl/zingo-zns-profile/blob/pr/zcashme-check/docs/zcashme-check/PR_DESCRIPTION.md).
- [`pr/kazakh-locale`](https://github.com/waynescript1-ctrl/zingo-zns-profile/tree/pr/kazakh-locale): the Kazakh catalog for the keys of `dev` and the Swap hop note fix, with [a PR description](https://github.com/waynescript1-ctrl/zingo-zns-profile/blob/pr/kazakh-locale/docs/kazakh/PR_DESCRIPTION.md).

## Author and tools
One author (Begzat Amangeldi). Code is written with an AI coding assistant (Claude Code) under the author's direction; commits from a second computer are signed "Wayne (laptop)".

Upstream: https://github.com/zingolabs/zingo-mobile (MIT). This repository is an independent fork made for the Zcash Build Weekend and is not endorsed by Zingo Labs.

Settings → Match names locally (off by default) resolves ZNS names against the registry downloaded to memory. The typed name reaches the indexer in no request. The download takes the route of Private lookups, Nym only when it is on. Jest tests with a mocked indexer show it, and one emulator run over Nym on mainnet downloaded 439 names in 5 pages from an unpublished APK of `5882a85`. It is not in the `rc3` APK. [docs/WHO_LEARNS_WHAT.md](docs/WHO_LEARNS_WHAT.md#match-names-locally-a-third-mode).

---

<sub><i>«Адамшылықтың алды – махаббат, ғадаләт, сезім.»<br>The foremost of humanity is love, justice, feeling. (Abai, Qara sözder, Word 45; translation ours)</i></sub>
