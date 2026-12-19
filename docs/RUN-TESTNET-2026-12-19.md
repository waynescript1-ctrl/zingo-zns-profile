# Testnet emulator run, 19 December 2026

| Item | Value |
| --- | --- |
| Build | Zingo release APK built from `4a9245e` |
| Device | Android emulator |
| Wallet | Wallet 2, a testnet wallet funded with TAZ |
| Other wallet | The Unstoppable fork, on the laptop's emulator, as the shop cashier |

## 1. The Ashyq Qor fund's donation link (path step 3)

The fund's donation link was opened in Zingo as a deep link. Send filled:

- To: `utest1y28l…cnl8jg`, read as "Unified address · Arrives shielded (Ironwood)".
- Amount: 0.002 TAZ.
- The AQ1 line under the memo: "Donation to auyl-mektep · donor code 115X5DVS".

The request label "Ashyq Qor auyl-mektep" is no `.zec` or `.zcash` name, and Send showed no name row for it. The review showed "Check by voice: truck · cotton · meteor · pillow", "Private" and "NYM Enhanced". The payment was cancelled on the review and Zingo sent nothing. The Unstoppable wallet paid the same request in tx `37dad24120f0c1317638b22f7958204b90a239588590ec3d637a3f5a96b50019`.

## 2. A real payment through Review and Confirm

The Unstoppable cashier made invoice #8 for 300 KZT: 0.00097291 TAZ with the memo `AQ1|dukeni-almaty|E7G2V9F5|#8 300 KZT`. Its link was pasted into Zingo. The review showed "Check by voice: elbow · robot · garage · yacht", and the payment was sent with "Send through NYM".

The first try failed with "Couldn't send it … It didn't get through NYM, so no TAZ left your wallet". The tunnel transport to `testnet.zec.rocks:443` passed its deadline. History listed the payment as Failed.

The second try ended with "Sent · Confirmed in 3 blocks", tx `7001c6198300ff7777a1cd91093ccbc73c3b1b9e8aadaff73eeaf2f2b959cde7`. The cashier then showed the order as "Paid ✓ · Paid after expiry".

Screens of this run, captured on the emulator: [Review](img/testnet-b3-zingo-review.png), [the first try, failed](img/testnet-b5a-zingo-nym-timeout.png), [Sent](img/testnet-b5-zingo-sent.png).

## A wording bug the run found

The fund ledger reads the invoice memo as an AQ1 donation, and the `4a9245e` build showed it as one. Send said "Donation to dukeni-almaty · donor code …", the sent screen said that the fund's audit page lists this donation, and History said "Your donation". Commit `3718f94` shows a memo whose note is `#<order> <amount> KZT` as an invoice: "Invoice #8 · 300 ₸ · dukeni-almaty" and an invoice code, with no audit line. The `rc3` release APK, built from `da5fc83`, was later installed on the same emulator wallet and showed the #8 link as "Invoice #8 · 300 ₸ · dukeni-almaty · invoice code E7G2V9F5" ([screen](img/testnet-z-invoice-fixed.png)). Its History lists the paid #8 as "Invoice payment · dukeni-almaty" and the first try as "Failed" ([screen](img/rc3-history-invoice-tag.png)).

## What did not run

The name warnings on the review (the pin, the Zcash.me note and the request label row) need a payment to a ZNS name, and this run paid two links without one. A later run that day showed the fresh-name card and the request label check on a testnet Review with nothing sent ([README](../README.md#what-is-proven-what-is-not)). Nothing ran on a physical phone.
