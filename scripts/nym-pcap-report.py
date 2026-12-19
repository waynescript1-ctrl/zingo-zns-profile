#!/usr/bin/env python3
"""Lists where an emulator capture went and fails when a name lookup left
the phone directly.

Usage:
  python3 scripts/nym-pcap-report.py capture.pcap [--repo DIR] [--guest IP]
  python3 scripts/nym-pcap-report.py --self-test

Reads a pcap or pcapng file (Ethernet, raw IP or Linux cooked capture),
IPv4 and IPv6, TCP and UDP. It prints one row per remote endpoint with
the bytes both ways, the TLS ClientHello SNI of TCP flows, and the names
the phone asked DNS for on port 53. Each row gets a class:

  zns-direct    a ZNS indexer or Zcash.me host (any *.zcash.me name)
  lightwalletd  a host from app/uris/serverUris.ts or the server list
  nym           a Nym API, validator or front door host from the Nym SDK
  nym-gateway?  no name seen, TCP port 9000 or 9001 (Nym gateway ports);
                a guess by port only
  dns           a DNS server, DNS over TLS (853) or a DNS over HTTPS host
  app-other     price, swap and explorer hosts from the app's sources
  android       Google and Android system hosts
  unknown       none of the above

Exit status: 0 when no zns-direct name shows in DNS, SNI or a DNS answer
for an address the phone connected to; 1 when one does; 2 for a file it cannot read.
Python 3 standard library only.
"""

import argparse
import ipaddress
import os
import re
import struct
import sys
import tempfile

# --- host lists -----------------------------------------------------------

ZNS_SUFFIX = 'zcash.me'

# Hosts found in the strings of libzingo_nym_proxy_ffi.so of
# zingo-binding-layer 9.0.0 (the Nym SDK inside the app): the Nym API,
# its RPC, and the domain-fronting doors the SDK may use to reach them.
NYM_HOSTS = [
    'nymtech.net',
    'nym.com',
    'nymvpn.com',
    'nym-frontdoor.global.ssl.fastly.net',
    'nymvpn-frontdoor.global.ssl.fastly.net',
    'nym-frontdoor.vercel.app',
    'cdn1.media-platform.net',
    'edge1.streaming-gateway.com',
]
# DNS over HTTPS hosts in the same library, plus common Android ones.
DOH_HOSTS = ['cloudflare-dns.com', 'dns.quad9.net', 'dns.google', 'one.one.one.one']
NYM_GATEWAY_PORTS = {9000, 9001}
ANDROID_SUFFIXES = [
    'google.com', 'googleapis.com', 'gstatic.com', 'android.com',
    'googleusercontent.com', 'gvt1.com', 'gvt2.com', 'gvt3.com',
    'google', 'youtube.com', 'doubleclick.net', 'app-measurement.com',
    'crashlytics.com', 'firebaseio.com', 'ggpht.com', 'googlevideo.com',
]

URL_HOST = re.compile(r'https?://([A-Za-z0-9.-]+)')


def hosts_in(paths):
    """Hostnames of every http(s) URL literal in the given files."""
    found = set()
    for path in paths:
        try:
            with open(path, encoding='utf-8') as f:
                found.update(h.lower().rstrip('.') for h in URL_HOST.findall(f.read()))
        except OSError:
            pass
    return found


def source_files(repo, subdir):
    base = os.path.join(repo, subdir)
    out = []
    for root, _dirs, files in os.walk(base):
        for name in files:
            if name.endswith(('.ts', '.tsx')) and '.test.' not in name:
                out.append(os.path.join(root, name))
    return out


def load_host_lists(repo):
    """Builds the class lists from the app's own constants."""
    uris = os.path.join(repo, 'app', 'uris')
    lwd = hosts_in([os.path.join(uris, 'serverUris.ts'),
                    os.path.join(uris, 'fetchServerList.ts')])
    zns = hosts_in([os.path.join(uris, 'znsRpc.ts'),
                    os.path.join(uris, 'zcashMeProfile.ts'),
                    os.path.join(uris, 'resolveZnsName.ts')])
    other = hosts_in(source_files(repo, os.path.join('app', 'price'))
                     + source_files(repo, os.path.join('app', 'swap'))
                     + source_files(repo, os.path.join('app', 'utils')))
    # A ZNS or Zcash.me host is never filed under another class.
    zns.update(h for h in lwd | other if under(h, ZNS_SUFFIX))
    lwd = {h for h in lwd if not under(h, ZNS_SUFFIX)}
    other = {h for h in other if not under(h, ZNS_SUFFIX)} - lwd
    return {'zns': zns, 'lightwalletd': lwd, 'other': other}


def under(host, suffix):
    host = host.lower().rstrip('.')
    return host == suffix or host.endswith('.' + suffix)


def classify(names, port, proto, lists):
    """The class of a remote endpoint from the names seen for it."""
    names = [n.lower().rstrip('.') for n in names]
    if any(under(n, ZNS_SUFFIX) or n in lists['zns'] for n in names):
        return 'zns-direct'
    if any(n in lists['lightwalletd'] for n in names):
        return 'lightwalletd'
    if any(under(n, h) for n in names for h in NYM_HOSTS):
        return 'nym'
    if port in (53, 853) or any(under(n, h) for n in names for h in DOH_HOSTS):
        return 'dns'
    if any(n in lists['other'] for n in names):
        return 'app-other'
    if any(under(n, s) for n in names for s in ANDROID_SUFFIXES):
        return 'android'
    if not names and proto == 'tcp' and port in NYM_GATEWAY_PORTS:
        return 'nym-gateway?'
    return 'unknown'

# --- capture formats ------------------------------------------------------


class CaptureError(Exception):
    pass


def read_packets(data):
    """Yields (linktype, frame bytes) from pcap or pcapng data."""
    if len(data) < 24:
        raise CaptureError('file too short for a capture header')
    magic = data[:4]
    if magic == b'\x0a\x0d\x0d\x0a':
        yield from read_pcapng(data)
        return
    if magic in (b'\xd4\xc3\xb2\xa1', b'\x4d\x3c\xb2\xa1'):
        end = '<'
    elif magic in (b'\xa1\xb2\xc3\xd4', b'\xa1\xb2\x3c\x4d'):
        end = '>'
    else:
        raise CaptureError('not a pcap or pcapng file (magic %s)' % magic.hex())
    linktype = struct.unpack(end + 'I', data[20:24])[0] & 0x0FFFFFFF
    off = 24
    while off + 16 <= len(data):
        incl = struct.unpack(end + 'I', data[off + 8:off + 12])[0]
        off += 16
        if off + incl > len(data):
            break
        yield linktype, data[off:off + incl]
        off += incl


def read_pcapng(data):
    end = '<'
    links = []
    off = 0
    while off + 12 <= len(data):
        btype = struct.unpack(end + 'I', data[off:off + 4])[0]
        if btype == 0x0A0D0D0A:
            bom = data[off + 8:off + 12]
            end = '<' if bom == b'\x4d\x3c\x2b\x1a' else '>'
            links = []
        blen = struct.unpack(end + 'I', data[off + 4:off + 8])[0]
        if blen < 12 or off + blen > len(data):
            break
        body = data[off + 8:off + blen - 4]
        if btype == 1:
            links.append(struct.unpack(end + 'H', body[:2])[0])
        elif btype == 6 and len(body) >= 20:
            iface, _th, _tl, cap = struct.unpack(end + 'IIII', body[:16])
            if iface < len(links):
                yield links[iface], body[20:20 + cap]
        elif btype == 3 and links:
            yield links[0], body[4:]
        off += blen


def ip_payload(linktype, frame):
    """Returns (ethertype-like version, ip bytes) or None."""
    if linktype == 1:  # Ethernet
        off, etype = 12, None
        while off + 2 <= len(frame):
            etype = struct.unpack('>H', frame[off:off + 2])[0]
            if etype in (0x8100, 0x88A8):
                off += 4
                continue
            break
        rest = frame[off + 2:]
    elif linktype in (101, 12, 14):  # raw IP
        rest = frame
        etype = 0x0800 if rest and rest[0] >> 4 == 4 else 0x86DD
    elif linktype == 113:  # Linux cooked v1
        etype = struct.unpack('>H', frame[14:16])[0]
        rest = frame[16:]
    elif linktype == 276:  # Linux cooked v2
        etype = struct.unpack('>H', frame[0:2])[0]
        rest = frame[20:]
    else:
        return None
    if etype in (0x0800, 0x86DD):
        return etype, rest
    return None


def parse_ip(etype, pkt):
    """Returns (src, dst, proto number, transport bytes) or None."""
    if etype == 0x0800 and len(pkt) >= 20:
        ihl = (pkt[0] & 0x0F) * 4
        total = struct.unpack('>H', pkt[2:4])[0] or len(pkt)
        frag = struct.unpack('>H', pkt[6:8])[0] & 0x1FFF
        if frag:
            return None
        return (str(ipaddress.IPv4Address(pkt[12:16])),
                str(ipaddress.IPv4Address(pkt[16:20])), pkt[9], pkt[ihl:total])
    if etype == 0x86DD and len(pkt) >= 40:
        nxt, off = pkt[6], 40
        plen = struct.unpack('>H', pkt[4:6])[0]
        end = 40 + plen if plen else len(pkt)
        while nxt in (0, 43, 60) and off + 8 <= len(pkt):
            nxt, off = pkt[off], off + (pkt[off + 1] + 1) * 8
        if nxt == 44:
            return None
        return (str(ipaddress.IPv6Address(pkt[8:24])),
                str(ipaddress.IPv6Address(pkt[24:40])), nxt, pkt[off:end])
    return None

# --- DNS and TLS ----------------------------------------------------------


def dns_name(msg, off, depth=0):
    labels = []
    while off < len(msg) and depth < 20:
        n = msg[off]
        if n == 0:
            return '.'.join(labels), off + 1
        if n & 0xC0 == 0xC0:
            ptr = struct.unpack('>H', msg[off:off + 2])[0] & 0x3FFF
            rest, _ = dns_name(msg, ptr, depth + 1)
            return '.'.join(labels + ([rest] if rest else [])), off + 2
        labels.append(msg[off + 1:off + 1 + n].decode('ascii', 'replace'))
        off += 1 + n
    raise ValueError('bad name')


def parse_dns(msg):
    """Returns (is response, [query names], [(name, ip)] answers)."""
    if len(msg) < 12:
        raise ValueError('short')
    flags, qd, an = struct.unpack('>HHH', msg[2:8])
    off, qs, answers = 12, [], []
    for _ in range(qd):
        name, off = dns_name(msg, off)
        off += 4
        qs.append(name)
    for _ in range(an):
        name, off = dns_name(msg, off)
        rtype, _cls, _ttl, rdlen = struct.unpack('>HHIH', msg[off:off + 10])
        rdata = msg[off + 10:off + 10 + rdlen]
        off += 10 + rdlen
        if rtype == 1 and rdlen == 4:
            answers.append((name, str(ipaddress.IPv4Address(rdata))))
        elif rtype == 28 and rdlen == 16:
            answers.append((name, str(ipaddress.IPv6Address(rdata))))
    return bool(flags & 0x8000), qs, answers


def client_hello_sni(stream):
    """The SNI of a TLS ClientHello at the start of `stream`, or None."""
    msg = b''
    off = 0
    while off + 5 <= len(stream) and stream[off] == 0x16:
        rlen = struct.unpack('>H', stream[off + 3:off + 5])[0]
        msg += stream[off + 5:off + 5 + rlen]
        off += 5 + rlen
        if len(msg) >= 4 and len(msg) >= 4 + int.from_bytes(msg[1:4], 'big'):
            break
    if len(msg) < 4 or msg[0] != 1:
        return None
    body = msg[4:4 + int.from_bytes(msg[1:4], 'big')]
    try:
        p = 34
        p += 1 + body[p]
        p += 2 + struct.unpack('>H', body[p:p + 2])[0]
        p += 1 + body[p]
        ext_end = p + 2 + struct.unpack('>H', body[p:p + 2])[0]
        p += 2
        while p + 4 <= ext_end:
            etype, elen = struct.unpack('>HH', body[p:p + 4])
            if etype == 0:
                q = p + 4 + 2
                while q + 3 <= p + 4 + elen:
                    ntype, nlen = body[q], struct.unpack('>H', body[q + 1:q + 3])[0]
                    if ntype == 0:
                        return body[q + 3:q + 3 + nlen].decode('ascii', 'replace')
                    q += 3 + nlen
            p += 4 + elen
    except (IndexError, struct.error):
        return None
    return None

# --- analysis -------------------------------------------------------------


def is_private(ip):
    a = ipaddress.ip_address(ip)
    return a.is_private or a.is_loopback or a.is_link_local


def analyse(data, guest=None):
    """Flows keyed by (remote ip, port, proto) with bytes, SNI and DNS."""
    flows = {}
    streams = {}
    dns_queries = []
    answers = {}
    syn_client = {}
    for linktype, frame in read_packets(data):
        got = ip_payload(linktype, frame)
        if not got:
            continue
        parsed = parse_ip(*got)
        if not parsed:
            continue
        src, dst, proto, seg = parsed
        if proto == 6 and len(seg) >= 20:
            sport, dport, seq = struct.unpack('>HHI', seg[:8])
            flags = seg[13]
            payload = seg[(seg[12] >> 4) * 4:]
            pname = 'tcp'
        elif proto == 17 and len(seg) >= 8:
            sport, dport = struct.unpack('>HH', seg[:4])
            payload, seq, flags, pname = seg[8:], 0, 0, 'udp'
        else:
            continue
        key = tuple(sorted([(src, sport), (dst, dport)]))
        if pname == 'tcp' and flags & 0x12 == 0x02:
            syn_client[key] = (src, sport)
        if guest:
            to_remote = src == guest
        elif key in syn_client:
            to_remote = syn_client[key] == (src, sport)
        elif is_private(src) != is_private(dst):
            to_remote = is_private(src)
        else:
            to_remote = sport > dport
        remote, rport = (dst, dport) if to_remote else (src, sport)
        fkey = (remote, rport, pname)
        f = flows.setdefault(fkey, {'out': 0, 'in': 0, 'sni': set()})
        f['out' if to_remote else 'in'] += len(payload)
        if pname == 'udp' and 53 in (sport, dport) and payload:
            try:
                resp, qs, ans = parse_dns(payload)
            except (ValueError, IndexError, struct.error):
                continue
            if not resp:
                dns_queries.extend(qs)
            for name, ip in ans:
                answers.setdefault(ip, set()).add(name.lower())
        if pname == 'tcp' and to_remote and payload:
            s = streams.setdefault((src, sport, remote, rport), {})
            if len(s) < 64:
                s.setdefault(seq, payload)
    for (_src, _sport, remote, rport), segs in streams.items():
        stream = b''.join(segs[k] for k in sorted(segs))
        if rport == 53:
            try:
                _r, qs, _a = parse_dns(stream[2:])
                dns_queries.extend(qs)
            except (ValueError, IndexError, struct.error):
                pass
            continue
        sni = client_hello_sni(stream)
        if sni:
            flows[(remote, rport, 'tcp')]['sni'].add(sni.lower())
    return flows, dns_queries, answers


def report(data, lists, guest=None, out=sys.stdout):
    flows, queries, answers = analyse(data, guest)
    rows = []
    leaks = set()
    for (ip, port, proto), f in flows.items():
        names = sorted(f['sni'] | answers.get(ip, set()))
        cls = classify(names, port, proto, lists)
        if cls == 'zns-direct':
            leaks.update(n for n in names if under(n, ZNS_SUFFIX) or n in lists['zns'])
        rows.append((cls, ip, port, proto, f['out'], f['in'],
                     ','.join(sorted(f['sni'])) or '-',
                     ','.join(sorted(answers.get(ip, set()) - f['sni'])) or '-'))
    order = ['zns-direct', 'lightwalletd', 'nym', 'nym-gateway?', 'dns',
             'app-other', 'android', 'unknown']
    rows.sort(key=lambda r: (order.index(r[0]), -(r[4] + r[5])))
    p = lambda *a: print(*a, file=out)
    p('%-13s %-40s %-5s %10s %10s  %-34s %s' % (
        'class', 'remote ip:port', 'proto', 'bytes out', 'bytes in', 'TLS SNI', 'DNS name'))
    for cls, ip, port, proto, o, i, sni, dn in rows:
        hostport = ('[%s]:%d' if ':' in ip else '%s:%d') % (ip, port)
        p('%-13s %-40s %-5s %10d %10d  %-34s %s' % (cls, hostport, proto, o, i, sni, dn))
    p('')
    p('DNS queries on port 53 (%d):' % len(queries))
    counts = {}
    for q in queries:
        counts[q.lower()] = counts.get(q.lower(), 0) + 1
    for name in sorted(counts):
        cls = classify([name], 0, 'udp', lists)
        if cls == 'zns-direct':
            leaks.add(name)
        p('  %-50s x%-3d %s' % (name, counts[name], cls))
    p('')
    totals = {}
    for r in rows:
        totals[r[0]] = totals.get(r[0], 0) + r[4] + r[5]
    p('Bytes by class: ' + ', '.join('%s %d' % (c, totals[c]) for c in order if c in totals))
    if any(r[2] == 853 for r in rows):
        p('WARNING: DNS over TLS (port 853) seen. Names asked that way are '
          'invisible here; turn Private DNS off on the emulator and capture again.')
    if any(r[0] == 'dns' and r[2] == 443 for r in rows):
        p('NOTE: DNS over HTTPS seen (the Nym SDK resolves its own API hosts '
          'that way). Those names are invisible here.')
    if not queries:
        p('NOTE: no DNS query on port 53 in this capture.')
    if leaks:
        p('RESULT: FAIL. A ZNS or Zcash.me host left the phone directly: '
          + ', '.join(sorted(leaks)))
        return 1
    p('RESULT: PASS. No ZNS or Zcash.me host in DNS queries, DNS answers '
      'for connected addresses, or TLS SNI.')
    return 0

# --- self-test ------------------------------------------------------------


def _csum(b):
    if len(b) % 2:
        b += b'\0'
    s = sum(struct.unpack('>%dH' % (len(b) // 2), b))
    while s >> 16:
        s = (s & 0xFFFF) + (s >> 16)
    return ~s & 0xFFFF


def _ipv4(src, dst, proto, seg):
    h = struct.pack('>BBHHHBBH4s4s', 0x45, 0, 20 + len(seg), 1, 0, 64, proto, 0,
                    ipaddress.IPv4Address(src).packed, ipaddress.IPv4Address(dst).packed)
    h = h[:10] + struct.pack('>H', _csum(h)) + h[12:]
    return h + seg


def _ipv6(src, dst, proto, seg):
    return (struct.pack('>IHBB', 6 << 28, len(seg), proto, 64)
            + ipaddress.IPv6Address(src).packed + ipaddress.IPv6Address(dst).packed + seg)


def _eth(ip, etype=0x0800):
    return b'\x52\x54\x00\x12\x35\x02' + b'\x52\x54\x00\x12\x34\x56' + struct.pack('>H', etype) + ip


def _udp(sport, dport, payload):
    return struct.pack('>HHHH', sport, dport, 8 + len(payload), 0) + payload


def _tcp(sport, dport, seq, flags, payload=b''):
    return struct.pack('>HHIIBBHHH', sport, dport, seq, 0, 5 << 4, flags, 65535, 0, 0) + payload


def _qname(name):
    return b''.join(bytes([len(p)]) + p.encode() for p in name.split('.')) + b'\0'


def _dns_query(name, qid=0x1234):
    return struct.pack('>HHHHHH', qid, 0x0100, 1, 0, 0, 0) + _qname(name) + b'\x00\x01\x00\x01'


def _dns_answer(name, ip, qid=0x1234):
    q = _qname(name) + b'\x00\x01\x00\x01'
    a = b'\xc0\x0c' + struct.pack('>HHIH', 1, 1, 60, 4) + ipaddress.IPv4Address(ip).packed
    return struct.pack('>HHHHHH', qid, 0x8180, 1, 1, 0, 0) + q + a


def _client_hello(sni):
    host = sni.encode()
    sn = struct.pack('>HBH', len(host) + 3, 0, len(host)) + host
    ext = struct.pack('>HH', 0, len(sn)) + sn
    body = (b'\x03\x03' + b'\x11' * 32 + b'\x00' + b'\x00\x02\x13\x01'
            + b'\x01\x00' + struct.pack('>H', len(ext)) + ext)
    hs = b'\x01' + len(body).to_bytes(3, 'big') + body
    return b'\x16\x03\x01' + struct.pack('>H', len(hs)) + hs


def _pcap(frames):
    out = struct.pack('<IHHiIII', 0xA1B2C3D4, 2, 4, 0, 0, 65535, 1)
    for i, fr in enumerate(frames):
        out += struct.pack('<IIII', i, 0, len(fr), len(fr)) + fr
    return out


def _pcapng(frames):
    def block(t, body):
        body += b'\0' * (-len(body) % 4)
        n = 12 + len(body)
        return struct.pack('<II', t, n) + body + struct.pack('<I', n)
    out = block(0x0A0D0D0A, struct.pack('<IHHq', 0x1A2B3C4D, 1, 0, -1))
    out += block(1, struct.pack('<HHI', 1, 0, 65535))
    for fr in frames:
        out += block(6, struct.pack('<IIIII', 0, 0, 0, len(fr), len(fr)) + fr)
    return out


def _capture(dns_name_, sni, fmt=_pcap):
    guest, dns, server = '10.0.2.15', '10.0.2.3', '203.0.113.7'
    hello = _client_hello(sni)
    return fmt([
        _eth(_ipv4(guest, dns, 17, _udp(40000, 53, _dns_query(dns_name_)))),
        _eth(_ipv4(dns, guest, 17, _udp(53, 40000, _dns_answer(dns_name_, server)))),
        _eth(_ipv4(guest, server, 6, _tcp(50000, 443, 100, 0x02))),
        _eth(_ipv4(server, guest, 6, _tcp(443, 50000, 900, 0x12))),
        # The ClientHello split over two segments, sent out of order.
        _eth(_ipv4(guest, server, 6, _tcp(50000, 443, 101 + 20, 0x18, hello[20:]))),
        _eth(_ipv4(guest, server, 6, _tcp(50000, 443, 101, 0x18, hello[:20]))),
    ])


def self_test():
    lists = {'zns': {'light.zcash.me', 'zcash.me'},
             'lightwalletd': {'zec.rocks', 'zec.global'}, 'other': {'api.coinbase.com'}}
    failures = []

    def check(label, cond):
        print('  %s %s' % ('ok  ' if cond else 'FAIL', label))
        if not cond:
            failures.append(label)

    leak = _capture('light.zcash.me', 'zcash.me')
    flows, queries, answers = analyse(leak)
    check('the DNS query name is read', queries == ['light.zcash.me'])
    check('the DNS answer maps the address to the name',
          answers.get('203.0.113.7') == {'light.zcash.me'})
    check('the SNI of a split, reordered ClientHello is read',
          flows[('203.0.113.7', 443, 'tcp')]['sni'] == {'zcash.me'})
    check('bytes are counted per remote endpoint',
          flows[('203.0.113.7', 443, 'tcp')]['out'] == len(_client_hello('zcash.me')))
    sink = open(os.devnull, 'w')
    check('a ZNS host in DNS and SNI exits 1', report(leak, lists, out=sink) == 1)
    check('a ZNS host in SNI alone exits 1',
          report(_capture('zec.rocks', 'light.zcash.me'), lists, out=sink) == 1)
    check('a ZNS host in DNS alone exits 1',
          report(_capture('zcash.me', 'validator.nymtech.net'), lists, out=sink) == 1)
    check('a subdomain of zcash.me counts as ZNS',
          report(_capture('www.zcash.me', 'zec.rocks'), lists, out=sink) == 1)
    v6 = _pcap([_eth(_ipv6('fec0::15', 'fec0::3', 17,
                            _udp(40001, 53, _dns_query('zcash.me'))), 0x86DD)])
    _, queries, _ = analyse(v6)
    check('a DNS query over IPv6 is read', queries == ['zcash.me'])
    clean = _capture('validator.nymtech.net', 'zec.rocks')
    check('lightwalletd and Nym traffic exits 0', report(clean, lists, out=sink) == 0)
    check('a pcapng capture is read the same way',
          report(_capture('light.zcash.me', 'x.example', _pcapng), lists, out=sink) == 1)
    flows, _, _ = analyse(clean)
    names = flows[('203.0.113.7', 443, 'tcp')]['sni']
    check('the classes are lightwalletd and nym',
          classify(names, 443, 'tcp', lists) == 'lightwalletd'
          and classify(['validator.nymtech.net'], 443, 'tcp', lists) == 'nym')
    check('an unnamed TCP 9001 endpoint is a gateway guess',
          classify([], 9001, 'tcp', lists) == 'nym-gateway?')
    check('a lookalike of zcash.me is not ZNS', not under('evilzcash.me', ZNS_SUFFIX))
    with tempfile.TemporaryDirectory() as d:
        bad = os.path.join(d, 'x.pcap')
        with open(bad, 'wb') as f:
            f.write(b'plain text with no capture header')
        check('a file that is no capture exits 2', main([bad], out=sink, err=sink) == 2)
    sink.close()
    print('self-test: %s' % ('FAILED' if failures else 'passed'))
    return 1 if failures else 0


def main(argv=None, out=sys.stdout, err=sys.stderr):
    ap = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    ap.add_argument('pcap', nargs='?')
    ap.add_argument('--repo', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
    ap.add_argument('--guest', help='the emulator address, default: guessed per flow')
    ap.add_argument('--self-test', action='store_true')
    args = ap.parse_args(argv)
    if args.self_test:
        return self_test()
    if not args.pcap:
        ap.error('give a capture file or --self-test')
    lists = load_host_lists(args.repo)
    if not lists['zns']:
        print('cannot read the ZNS hosts from %s/app/uris' % args.repo, file=err)
        return 2
    try:
        with open(args.pcap, 'rb') as f:
            data = f.read()
        return report(data, lists, args.guest, out)
    except (OSError, CaptureError) as e:
        print('cannot read %s: %s' % (args.pcap, e), file=err)
        return 2


if __name__ == '__main__':
    sys.exit(main())
