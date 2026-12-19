# Part of a pipeline

Moved from the README.

This fork is one of five separate projects by the same author. Each works alone and is submitted on its own. Together they follow one gift: Aigerim from Pavlodar helps an animal shelter.

1. Aigerim scans the shelter's QR. The link is checked before she pays (zip321-kit).
2. She pays in tenge, and the shop or fund sees "paid" only after the payment is in a block (Unstoppable Kazakhstan, category I).
3. **She is sure she pays the real shelter: its name leads to its address, with a warning when that address changed (this fork, Zingo × ZNS, category II).**
4. Her gift is hidden, the fund's books are open, and her vote is counted (Ashyq Qor, category IV).
5. The fund decides by rules: discussion, quorum, veto, milestone reports (ZIP 1016).
6. Reports and receipts are sealed in Zcash (Mor, category III).
7. Anyone buys an AI check "does the fund keep its word" for cents in ZEC, and the AI pays for its own model (Overpay).

What this fork does today:

- Step 3. A typed name resolves to its address on Send. Look-alike names are stopped before any lookup. The review shows the Zcash.me profile with the same name and warns when the name now points to another address than at the last payment. All of this is covered by Jest tests and Storybook stories. On an Android 14 emulator a name resolved over clearnet and over Nym. On a testnet emulator wallet the fund's link opened and a shop invoice was paid through Review and Confirm over Nym ([RUN-TESTNET-2026-12-19.md](RUN-TESTNET-2026-12-19.md)). The name warnings on the review were not reached on a device.
- Step 1. The `zcash:` request parser fixes nine upstream defects, each shown by a test ([docs/UPSTREAM_BUGS.md](UPSTREAM_BUGS.md)).
- Step 4. History tags AQ1 donations, votes, spends and anchors of the Ashyq Qor fund format, with a donor code search (see [the README](../README.md#also-in-this-fork)).
- Step 3 with the fund's own request. The Ashyq Qor donation request of its live testnet round (0.01, an AQ1 memo, no label) is refused by this mainnet wallet, because its address is a testnet one. The same request with a mainnet address shows the AQ1 donation line and no label row: the fund publishes no ZNS name, so there is no name to check (`__tests__/Send.scanEntry.unit.tsx`). A testnet Zingo opened the request on an emulator ([RUN-TESTNET-2026-12-19.md](RUN-TESTNET-2026-12-19.md)).
- Steps 2, 5, 6 and 7 are not in this fork.

Repository links of the other projects follow on Sunday.
