# How to repeat the live runs

These steps repeat what ran on the Android emulator on 20 Dec 2026 ([README](../README.md#what-is-proven-what-is-not), [NAME_REGISTRATION.md](NAME_REGISTRATION.md)). The first-run screens of a new testnet wallet were not recorded here. Step 2 names the setting only.

1. **Get the app.** In a clone, run `yarn`, then `yarn android:prod` with the emulator running ([BUILD_AND_TEST.md](BUILD_AND_TEST.md)). The runs of 20 Dec used a prod release arm64 APK of `67816f7`. The pre-release `rc4` APK (`3e18bb8`, [BUILD_AND_TEST.md](BUILD_AND_TEST.md)) has Get a name and the fix `db246dd`. The older `rc3` APK predates Get a name and cannot repeat steps 4 to 6.
2. **Use testnet.** Settings → server: the testnet default `https://testnet.zec.rocks:443` (`app/uris/serverUris.ts`). Wait for the sync. The wallet needs an Orchard address.
3. **Get TAZ.** Send at least 0.03 TAZ per name to the wallet's address from another testnet wallet. The repository names no faucet. One name of 10 or more characters for 1 year cost about 0.0277 TAZ on 20 Dec 2026.
4. **Turn on Private lookups.** Settings → Privacy & Security → Private lookups (Nym) on. The first lookup over Nym can take about 40 s.
5. **Buy a name.** Receive → Get a name under the address card. Type a free name of 10 or more characters, choose 1 year, Check name, then Continue to Send. Leave the amount and the memo as filled, and confirm with Send through NYM. A send that fails over Nym leaves no funds spent and can be repeated after `db246dd`.
6. **Check the claim.** After 1 to 3 blocks open Get a name again. The request should read "… is yours. It is saved in Contacts." The claim txid and height are in `events` at `https://light.zcash.me/zns-testnet`.
7. **Pay a name.** On Send type a testnet name, such as one bought in step 5. The row resolves it and shows "via Nym". Enter 0.0001, open Review and Confirm.
8. **Zcash.me profile check.** This runs on mainnet only. With a mainnet wallet, type a name whose username has a Zcash.me profile and open Review. One Zcash.me note shows under the details. Cancel sends nothing.
9. **Match names locally.** Settings → Match names locally on. Type a name on Send again. The wallet downloads the whole registry, and the name lookup sends no request with the name ([WHO_LEARNS_WHAT.md](WHO_LEARNS_WHAT.md)).
