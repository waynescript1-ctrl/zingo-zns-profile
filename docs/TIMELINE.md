# Before and during the event

Moved from the README.

The event started on Saturday 19.12.2026 at 11:00 UTC+5 (06:00 UTC).

- The fork starts from upstream `dev` at `93dc58abb778860cd6a7ed445042fa42e44ad86f` (Zingo Labs, 2026-12-18 16:27 UTC). Everything in upstream Zingo, ZNS resolution in Send included, existed before this fork.
- On this branch, 153 commits sit on top of `93dc58a`, from 2026-12-18 17:14 UTC to 2026-12-19 04:30 UTC. **All 153 were made before the event started.** They hold the entry as it was at the start: the Zcash.me check, the review notes, the pins, the lookalike rule, Check my name, the address book lines, the Settings switch, the tests, the Storybook stories, the screenshots and the video. Together they change 160 files (+12 972 / −106 lines, images included).
- The last commit before the start is `f6a41ee63136761ddbf97b40e00ec55fc3296885` (2026-12-19 04:30 UTC).
- The [`zns-private-lookup`](https://github.com/waynescript1-ctrl/zingo-zns-profile/tree/zns-private-lookup) branch has 14 more commits, the last on 2026-12-19 02:18 UTC, also before the start.
- **During the event (19.12):** private lookups over Nym. The work covered the `Private lookups (Nym)` switch, the native `mixnetHttpRequest` (GET and POST through the wallet's Nym SOCKS5 proxy), the no-fallback rule, the *via Nym* tags and the mixnet run log in [`docs/nym/RUN-2026-12-19.md`](nym/RUN-2026-12-19.md). Then fixes found in review: the 33 s mixnet deadline for the pre-payment name check, the switch hidden where the app has no mixnet request, the mixnet message in Check my name and Check now, and Check my name cleaning a pasted name as Send does.
- **During the event (20.12):** three testnet names registered from the app (Receive, Get a name), a payment of 0.0001 TAZ to `zingopaytest.zec` over Nym, a mainnet receive of 0.0003 ZEC, the fix `db246dd` for a failed send that blocked a second purchase, the fix `709ca21` for a treasury address in capitals, and the `rc4` pre-release APK from `3e18bb8` ([NAME_REGISTRATION.md](NAME_REGISTRATION.md)).
- After the start, this README was rewritten to follow the event's submission template and the upstream README moved to `docs/UPSTREAM_README.md`. Any later commit is listed by:

```sh
git log --since=2026-12-19T06:00:00Z --format='%H %cI %s'
```

Times are git commit times.
