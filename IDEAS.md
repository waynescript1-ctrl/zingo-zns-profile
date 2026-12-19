# Ideas

## 18:53 — 5 идей (Zingo × ZNS)

1. **Look-alike name warning.** Before trusting a name, compare its Unicode skeleton (UTS #39 confusables) and edit distance with names the user already paid or pinned: `ashyq-q0r` vs `ashyq-qor` → red "looks like a name you know". Files: verification module + a review row. Check: unit tests with 0/o, l/1, Cyrillic а/Latin a. 2 h. Privacy/security 15 + usefulness; common attack nobody handles.
2. **Recently transferred or expiring name.** If ZNS data shows the name changed owner/address in the last N days or expires soon, add a "Why" row: "this name changed hands 2 days ago". Check: fixtures with dates. 1.5 h. Security + Zcash 25 (uses ZNS state, not just lookup).
3. **ZIP-321 gaps of the Rust crate as they affect Zingo.** Zingo parses links with the `zip321` Rust crate; our 147 vectors give it 132/147 (zip321-kit docs/CONFORMANCE.md). List the 15 and say which reach the Zingo send screen; guard the dangerous ones in the review step. Check: test per guarded vector. 2 h. Zcash 25 + code: concrete, measured.
4. **Label says one name, address belongs to another.** A request's `label` reads "Ashyq Qor fund" but the address resolves to a different ZNS name or none → warning "the link's label is not a verified name". Check: tests with label/name pairs. 1 h. Security; uses the new "what was checked" table.
5. **Same checks for a scanned QR.** Make the camera path go through the same review (name check, AQ1 line, warnings) as deep links; README row "deep link / QR / paste: same checks". Check: test of the shared entry point. 1.5 h. Functionality 30: one path for every way a link arrives.


## 16:53 — ОТ ПК (выполнить первыми)

ОТ ПК: владелец передал «обновление 4» (общая идея «подотчётная приватность», путь денег, ADOPTER_VALUE, сверх ТЗ по приоритету). Файлы в этой ветке: ACCOUNTABLE_PRIVACY.md (скопировать в docs/ своей рабочей ветки, ссылки на репо ПК оставить — станут публичными в вс), zip321-vectors.json (147 векторов ZIP-321: 45 valid / 102 invalid; формат: список {id, uri, valid, expect|error}) — прогнать через парсер Unstoppable.
ОТ ПК: в STATUS.md пиши время обновления точно; последние STATUS 15:50/16:20 отстают от коммитов.


## 15:56 — 5 ideas (Zingo, Category II focus)

1. **Category II checklist**: identity check reveals only name→address binding, nothing else; table "what the check proves / does not prove" (not age, not real name). ~0.5 h.
2. **Signed "this name is mine" challenge**: owner proves control of the name's address by a small self-payment with a nonce memo shown in the app (no new crypto). ~2 h.
3. **Emulator clip of the whole flow** (name → verify → warning → pay) 40 s; replace any Storybook images in README. ~1 h.
4. **Offline cache honesty**: show cache age on every verdict reached via Nym cache. ~0.5 h.
5. **Pay a fund by name**: ZNS name for a public fund → verify → payment link with memo (ties to the team's fund project). ~1.5 h.


## 14:53 — 5 ideas (Zingo × ZNS)

1. **Resolve a fund by name.** Register/lookup a testnet ZNS name for the Ashyq Qor fund (e.g. ashyq-qor) and show Zingo paying it with a vote memo after the Zcash.me check. ~1.5 h. Cross-project pipeline, real Zcash use.
2. **Viewing-key badge on profiles.** If a Zcash.me profile publishes a UFVK, show "books open" and a link to verify incoming totals; never import spend keys. ~2 h. Privacy-aware transparency.
3. **Name history warning.** Store first-seen address per name; if ZNS later returns another address, block one-tap pay until the user confirms. Tests with fixtures. ~1.5 h. Security 15 %.
4. **Lookup without leaking the name.** Batch the user's lookup with 3 decoy names (or registry snapshot) and document what the server learns. ~2 h. Privacy, measurable.
5. **Error copy in kk/ru/en.** All verification states (verified, mismatch, unknown, offline) translated and screenshotted. ~1 h. Usefulness for local users.


## 14:05 — 5 ideas (Zingo × ZNS)

1. **Emulator video of the whole check flow** (if idea 13:25-1 is done, this is the cut): 40 s: type name → Zcash.me verdict → lookalike warning → pin mismatch warning. Replace Storybook GIFs in README. ~1 h. Functionality evidence.
2. **Pin mismatch screen test on device data.** Simulate a name whose address changed since last payment; screenshot the warning; unit test of the fingerprint store migration. ~1.5 h. Security/usefulness — the feature protects money.
3. **Offline/timeout behaviour.** Zcash.me or Nym down → clear "could not verify" state, payment still possible with explicit confirm; tests for timeout. ~1 h. Robustness counts in Functionality.
4. **Registry freshness indicator for private lookup.** Show age of the downloaded ZNS registry and refresh; refuse to resolve with a registry older than N hours without a warning. ~1.5 h. Privacy + correctness.
5. **README "Who sees what" per mode with numbers.** Clearnet vs Nym vs private registry: bytes sent, parties, latency measured once. ~1 h. Privacy 15 % + Docs.


## 13:25 — 5 ideas (Zingo × ZNS)

1. **Run it on the Android emulator and replace Storybook shots.** Build prodDebug, emulator API 34, mainnet read-only or testnet, record: type `alice.zec` → Zcash.me check → pay screen; lookalike `аlice.zec` warning. Update screenshots and README "Known issues". ~2 h. Functionality 30 % — today the screenshots are Storybook, judges notice.
2. **Reverse lookup on Receive / history.** For an incoming payment address or a contact address, show the ZNS name if the registry maps it (local index from the downloaded registry, no per-address request). Check: unit test with fixture registry; screenshot. ~2 h. Listed in the brief, privacy-preserving by design.
3. **Signed message "this name is mine".** On Check my name: sign a short statement with the wallet's key (if zingolib exposes message signing) and show a verify view; otherwise document precisely why not. ~3 h. Creativity + Zcash use (signatures are in the brief).
4. **Who-sees-what table for every lookup path.** Clearnet / Nym / private registry download: what ZNS indexer, zcash.me, Nym gateway, light server see (name, IP, timing). One table in README + a test that the Nym path never sends the name over clearnet (mock transport). ~1.5 h. Privacy 15 %.
5. **Name registration deep link.** If in-wallet registration is too big, add "Register this name" that opens the official ZNS registration with a ZIP-321 payment request pre-filled (amount, memo) and explains it; label honestly as hand-off. ~1.5 h. Brief names in-wallet registration; this is a working partial.
