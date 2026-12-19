# Ideas

## 13:25 — 5 ideas (Zingo × ZNS)

1. **Run it on the Android emulator and replace Storybook shots.** Build prodDebug, emulator API 34, mainnet read-only or testnet, record: type `alice.zec` → Zcash.me check → pay screen; lookalike `аlice.zec` warning. Update screenshots and README "Known issues". ~2 h. Functionality 30 % — today the screenshots are Storybook, judges notice.
2. **Reverse lookup on Receive / history.** For an incoming payment address or a contact address, show the ZNS name if the registry maps it (local index from the downloaded registry, no per-address request). Check: unit test with fixture registry; screenshot. ~2 h. Listed in the brief, privacy-preserving by design.
3. **Signed message "this name is mine".** On Check my name: sign a short statement with the wallet's key (if zingolib exposes message signing) and show a verify view; otherwise document precisely why not. ~3 h. Creativity + Zcash use (signatures are in the brief).
4. **Who-sees-what table for every lookup path.** Clearnet / Nym / private registry download: what ZNS indexer, zcash.me, Nym gateway, light server see (name, IP, timing). One table in README + a test that the Nym path never sends the name over clearnet (mock transport). ~1.5 h. Privacy 15 %.
5. **Name registration deep link.** If in-wallet registration is too big, add "Register this name" that opens the official ZNS registration with a ZIP-321 payment request pre-filled (amount, memo) and explains it; label honestly as hand-off. ~1.5 h. Brief names in-wallet registration; this is a working partial.

