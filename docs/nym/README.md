# Private lookups over the Nym mixnet

Before a payment to a ZNS name, Zingo makes two lookups: a JSON-RPC `resolve` POST to the ZNS indexer (`light.zcash.me/zns-mainnet`) and a GET to `zcash.me/api/lookup/<name>`. Each one tells its server which name this phone is about to pay. With Settings → Private lookups (Nym) on, both requests travel the Nym mixnet, and the servers see a Nym exit address in place of the phone's.

The POST over Nym lives in the app's native layer, `MixnetHttp.kt`, which sends the request through the SOCKS5 endpoint of the zingolib Nym proxy. zingolib, its `mixnetFetch` included, is the upstream pin in `binding-layer.json` with no change.

The switch is off by default. The Android native path compiles and ran on a desktop JVM through a local SOCKS5 relay, and ran once on an Android 14 emulator through the zingolib Nym proxy (see [What ran where](#what-ran-where)).

## Screens

Storybook renders of the Send and review screens with private lookups on (the web Storybook, `npx storybook build -c .storybook-web`). They were captured from the stories, not from a phone.

| Name found through Nym | Mixnet unreachable |
| --- | --- |
| ![](shots/send-recipient-field--name-via-nym.png) | ![](shots/send-recipient-field--mixnet-unreachable.png) |
| ![](shots/send-zcash-me-note--verified-via-nym.png) | ![](shots/send-zcash-me-note--mixnet-unreachable.png) |

## Who sees what

| Party | Private lookups off | Private lookups on |
| --- | --- | --- |
| ZNS indexer (`light.zcash.me`) | The name and the phone's IP address | The name and the IP address of a Nym exit node |
| `zcash.me` | The username and the phone's IP address | The username and the IP address of a Nym exit |
| The phone's network (ISP, Wi-Fi operator) | A TLS connection to `light.zcash.me` and to `zcash.me`, and the DNS queries for both names | Traffic to a Nym entry gateway. No connection to either server |
| Nym entry gateway | Nothing | The phone's IP address. Sphinx packets it cannot read or link to a destination |
| Nym mix nodes | Nothing | Sphinx packets. Each node knows only the hop before and the hop after |
| Nym exit node | Nothing | The destination (hostname or IP) and port, and the timing and size of the TLS stream. The request itself stays inside TLS to the server |

The name still reaches the server in both modes. The mixnet hides who asked, not what was asked. Settings → Match names locally hides the name from the ZNS indexer by downloading the whole registry, over Nym when private lookups are on ([WHO_LEARNS_WHAT.md](../WHO_LEARNS_WHAT.md#match-names-locally-a-third-mode)).

The amount and the memo stay on the phone in both modes. A paid address stays there too, unless Show names in history is on. Then each unified address the wallet paid goes to the ZNS indexer as a reverse lookup, followed by a forward lookup of the name it returned. With Private lookups (Nym) on, both travel the mixnet, the indexer sees a Nym exit, and a name looked up this way carries "via Nym" in History.

## No silent fallback

With the switch on, a lookup that the mixnet cannot carry fails. It is never sent again over clearnet. The recipient field shows "Could not reach the name service through the mixnet, and nothing went out over the open internet. Paying by name is not possible now: tap to retry, or paste the address instead." The review, Check my name and the address book's Check now show "Couldn't reach the mixnet for alice. Retry, or turn off private lookups in Settings." The rule lives in `sendLookup` ([app/uris/lookupTransport.ts](../../app/uris/lookupTransport.ts)): it sends a request on the transport of the chosen route only, and a transport that answers for another route counts as a failure. [`__tests__/lookupTransport.unit.test.ts`](../../__tests__/lookupTransport.unit.test.ts) and [`__tests__/privateLookups.unit.test.ts`](../../__tests__/privateLookups.unit.test.ts) cover it. [`__tests__/lookupRoute.unit.test.ts`](../../__tests__/lookupRoute.unit.test.ts) runs the default wiring against a stand-in native module. [`__tests__/privateLookups.noFallback.unit.test.ts`](../../__tests__/privateLookups.noFallback.unit.test.ts) runs both lookups through it with a native request that fails, hangs or is missing. `bash scripts/verify-no-clearnet.sh` runs these suites with the other private lookup suites and prints a PASS/FAIL table. It captures no device traffic. Each statement of this page and its test: [THREAT_MODEL.md](../THREAT_MODEL.md).

A mixnet lookup has a 30 s deadline. A clearnet lookup keeps its 5 s deadline. The name check right before the review waits 33 s over the mixnet and 8 s over clearnet. Mixnet failures are not cached, and the next keystroke or tap asks again.

## How the request travels

```
lookupZcashMe / resolveZnsName / reverseZnsName
  → lookup()                      app/uris/lookupRoute.ts (route from the setting)
  → sendLookup('nym', …)          app/uris/lookupTransport.ts
  → mixnetHttp()                  app/walletBackend/utils/mixnetHttp.ts
  → NymTransportModule.mixnetHttpRequest   android/…/NymTransportModule.kt
  → OkHttp over SOCKS5 → the zingolib Nym proxy in the app process → mixnet → exit → server
```

zingolib's existing `mixnetFetch` sends GET only. The challenge asked for POST support, which the ZNS indexer needs. This fork adds it in the app's native layer: `mixnetHttpRequest` opens an `https` GET or POST through the SOCKS5 endpoint of the Nym proxy shim (`uniffi.zingo_nym_proxy_ffi`) that the app already hosts for Mixnet Mode. When the wallet runs its proxy, the lookup uses it. When it runs none, the module starts a proxy for lookups and stops it when the wallet starts its own or goes offline. No Rust code changed, and the Binding Layer pin is unchanged.

OkHttp hands the hostname to the proxy unresolved (a SOCKS5 domain address), and the phone makes no DNS query for it. The first version used `HttpsURLConnection`, and on a desktop JVM that resolved the name locally first. The relay run below caught it. The lookup then depends on the proxy shim resolving names on the far side, which was not tested on a device.

With the switch on, ZNS resolution uses the JSON-RPC call in [app/uris/znsRpc.ts](../../app/uris/znsRpc.ts) instead of zcashname-sdk, because the SDK calls the global `fetch`. The call is the SDK's own `resolve` method with the same parameters. The reverse lookup of Show names in history is the same `resolve` method with an address as the query and a limit of 5, as the SDK's `resolveAddress` sends it.

## What ran where

| Part | Status |
| --- | --- |
| The routing, the no-fallback rule, the request and answer parsing | Jest tests |
| The lookup code over the real mixnet | Two runs from a Mac with Nym's `mixFetch` as the transport: [RUN-2026-12-19.md](RUN-2026-12-19.md) |
| `mixnetHttpRequest` in Kotlin | `NymTransportModule.kt`, `MixnetHttp.kt` and `FfiOutcome.kt` compiled with Kotlin 2.1.20 against react-android 0.81.6 and the pinned Binding Layer classes, outside Gradle. On 19 December 2026 a full Gradle `assembleProdDebug` (arm64-v8a) built the app, with two manual steps outside the repository listed in the run's build notes. `mixnetHttp` ran on a desktop JVM (OkHttp 4.12.0) through a local SOCKS5 relay to clearnet: a ZNS `resolve` POST for `aarnott` came back with its address, a Zcash.me GET came back 404, an `http://` URL was refused, and the relay logged `CONNECT atyp=domain light.zcash.me:443` and `zcash.me:443`. On 19 December 2026 the full app ran on an Android 14 emulator with the switch on and resolved `abraham.zec` through the zingolib proxy: [RUN-ANDROID-2026-12-19.md](RUN-ANDROID-2026-12-19.md). Not run on a physical device |
| iOS | Not built. iOS has no `mixnetHttpRequest`, and Settings hides the switch there. A setting that is already on fails closed with the mixnet message |

The Mac proof and the app use different Nym clients. The proof shows that the app's lookup code, request format and parsing work over the mixnet and that the indexer accepts the POST from a Nym exit. The Android native path is covered by the emulator run.
