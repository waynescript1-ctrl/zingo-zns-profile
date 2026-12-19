# Capture check: name lookups with Private lookups (Nym) on

This run records every packet the emulator sends and checks that no ZNS or Zcash.me host appears on the wire while Private lookups (Nym) is on. `scripts/nym-pcap-report.py` reads the capture. It uses the Python 3 standard library only.

The check fails (exit 1) when `zcash.me`, `light.zcash.me` or any other `*.zcash.me` name shows in one of three places. These are a DNS query on port 53, a DNS answer for an address the phone then connected to, and the SNI of a TLS ClientHello.

## Before the run

Run the self-test once:

```
python3 scripts/nym-pcap-report.py --self-test
```

It builds small captures in memory (a DNS query, a DNS answer and a ClientHello split over two segments, in pcap and pcapng, IPv4 and IPv6) and checks the parser, the classes and the exit codes.

The app build must be the current branch, installed on an Android 14 AVD (`scripts/emulator_create.sh` makes one). The commands below call it `wl_demo`, change `-avd` to its name. The package is `org.ZingoLabs.Zingo`.

## Steps

1. Boot the emulator without a capture, open the app and set up the wallet. In Settings → Privacy & Security turn on Private lookups (Nym), Check names on Zcash.me and Show names in history. The settings are saved in the app.
2. Turn Private DNS off. Names asked over DNS over TLS do not show in a capture.
   ```
   adb shell settings put global private_dns_mode off
   adb shell settings get global private_dns_mode    # prints off
   ```
3. Close the emulator. Boot it again with the capture on:
   ```
   emulator -avd wl_demo -tcpdump ~/nym-on.pcap -no-snapshot-load
   ```
   The cold boot also empties the app's in-memory lookup cache. Every lookup below goes out again.
4. Open the app and wait for sync to start.
5. Send: type `abraham.zec` and wait for the row to show the address with "via Nym". The first lookup can take about 40 s.
6. Send: type `аbraham.zec` with a Cyrillic `а` (U+0430). The row reads "Letters from another alphabet". This step sends nothing.
7. Open History and wait 30 s for the names to load.
8. Receive → Check my name: type `abraham.zec`, press Check and wait for both lines.
9. Close the emulator. The capture file is complete once the emulator has quit.
10. Run the report:
    ```
    python3 scripts/nym-pcap-report.py ~/nym-on.pcap
    echo $?
    ```

The capture can also start and stop while the emulator runs. Use `adb emu network capture start ~/nym-on.pcap` and `adb emu network capture stop`, after the settings are on and the app has been force-stopped with `adb shell am force-stop org.ZingoLabs.Zingo`.

### Control run

Repeat steps 3 to 10 with Private lookups (Nym) off and the file `~/nym-off.pcap`. The report must show `light.zcash.me` in the DNS list and in a `zns-direct` row, and end with exit status 1. This run shows that the script finds the hosts in a real capture of this app.

## Reading the output

The table has one row per remote address and port, with the bytes sent and received, the TLS SNI and the names a DNS answer gave for that address. The rows are sorted by class, then by bytes.

| Class | Expected with Nym on |
| --- | --- |
| `zns-direct` | No rows. The DNS list holds no `zcash.me` name |
| `lightwalletd` | The server the wallet syncs from, for example `zec.global:443` |
| `nym` | Nym API and front door hosts (`validator.nymtech.net`, `nym-frontdoor.global.ssl.fastly.net` and others) when the Nym SDK asked the system DNS for them or sent their name as SNI |
| `nym-gateway?` | An address with no name on TCP 9000 or 9001, the Nym gateway ports. The class comes from the port only |
| `dns` | The emulator resolver `10.0.2.3:53`, and DNS over HTTPS hosts such as `cloudflare-dns.com` |
| `app-other`, `android` | Price sources, and Google services of the system image |
| `unknown` | Everything else. A Nym gateway on port 443 without SNI lands here |

The last lines give the bytes per class, the notes and `RESULT: PASS` or `RESULT: FAIL` with the hosts found. Exit status 0 is a pass, 1 a ZNS or Zcash.me host on the wire, and 2 a file the script cannot read.

The report shows each name the phone asks the system DNS for. A Nym host in the DNS list is the Nym SDK finding its own API, and it tells the network that the phone uses Nym. A `zcash.me` name in the DNS list fails the run, whatever the path that asked for it.

## Limits

- The capture holds the emulator's network card only. The SOCKS5 hop from OkHttp to the Nym proxy in the app process runs on the loopback interface inside the guest and is absent from the file.
- DNS over HTTPS and DNS over TLS hide the names they ask. The report prints a note when it sees either. The Nym SDK in `libzingo_nym_proxy_ffi.so` carries DNS over HTTPS resolvers (`cloudflare-dns.com`, `dns.quad9.net`).
- The script reads the SNI of TCP flows. QUIC on UDP 443 is listed with its bytes, and its SNI is left unread. The app's lookups use OkHttp over TCP.
- The Nym host list comes from the strings of `libzingo_nym_proxy_ffi.so` in zingo-binding-layer 9.0.0. Gateway addresses come from the Nym API at run time and are absent from that list.
- The ZNS, lightwalletd and app host lists are read from `app/uris/znsRpc.ts`, `app/uris/zcashMeProfile.ts`, `app/uris/serverUris.ts`, `app/uris/fetchServerList.ts` and the files under `app/price`, `app/swap` and `app/utils` when the script runs.

## Run of 19 Dec 2026

One capture with the emulator option `-tcpdump` ran during the Match names locally run on mainnet. The report listed DNS, Google services of the system image, mDNS and nothing of the wallet. Its own sync with `zec.global` was missing too. The wallet's packets took a path this capture did not record, and its `RESULT: PASS` shows nothing about the app. The report also noted DNS over TLS on port 853. The capture this file describes is still to be made.
