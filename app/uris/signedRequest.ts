// A payment request signed with a key derived from the wallet, so the payer
// can tell the request was not changed after its owner made it, and that the
// ZNS name it carries pays the same address.
//
// The signature rides in the URI fragment, `#zns-sig=v1.<name>.<key>.<sig>`.
// ZIP 321 defines no fragment, and a fragment is not part of the query, so a
// wallet that does not know it pays the request as before. A `req-` query
// parameter would make such wallets refuse the whole request, which is why
// it is not used.
//
// What it proves and what it does not: a ZNS record holds a name and an
// address, with no field for a user key. So the key travels in the request,
// and the check is two parts: the signature covers every byte of the
// request before the fragment (address, amount, memo, label), and the name's
// ZNS record must pay that same address. Anyone can sign a request with a
// key of their own; what they cannot do is make it say alice.zcash while it
// pays an address that alice.zcash's record does not hold, or change the
// amount or memo of a request someone else signed without the check failing.

import * as ed from '@noble/ed25519';
import { blake2b } from '@noble/hashes/blake2.js';
import { verifyEd25519 } from './znsRecordSignature';
import type { QrLabelCheck } from './qrLabel';
import { lookalikeReason, type LookalikeReason } from './lookalikeReason';

const FRAGMENT_KEY = 'zns-sig';
const VERSION = 'v1';
const NAME = /^[a-z0-9]{1,62}\.(?:zcash|zec)$/;
const B64URL = /^[A-Za-z0-9_-]+$/;

const toB64url = (bytes: Uint8Array): string => {
  let bin = '';
  bytes.forEach(b => {
    bin += String.fromCharCode(b);
  });
  return globalThis
    .btoa(bin)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/[=]+$/, '');
};

const b64urlToB64 = (s: string): string => {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  return b64 + '='.repeat((4 - (b64.length % 4)) % 4);
};

/** The text a request signature covers: a domain tag, the name and the request up to its fragment. */
export const requestSigningPayload = (alias: string, request: string): string =>
  `ZNS-REQ:${VERSION}:${alias}:${request}`;

/** The request without its fragment: what a wallet that knows no signature reads. */
export const requestBase = (uri: string): string => {
  const hash = uri.indexOf('#');
  return hash < 0 ? uri : uri.slice(0, hash);
};

/** The per-wallet request key: 32 bytes hashed from the wallet's seed under a tag of their own. */
export const requestKeyFromSeed = (seed: string): Uint8Array =>
  blake2b(new TextEncoder().encode(`ZNS-REQ-KEY:${VERSION}\0${seed}`), {
    dkLen: 32,
  });

/** The request with a signature by `secret` for `alias` in its fragment. */
export const signRequest = (
  uri: string,
  alias: string,
  secret: Uint8Array,
): string => {
  const base = requestBase(uri);
  const message = new TextEncoder().encode(requestSigningPayload(alias, base));
  const signature = ed.sign(message, secret);
  const key = ed.getPublicKey(secret);
  return `${base}#${FRAGMENT_KEY}=${VERSION}.${alias}.${toB64url(key)}.${toB64url(signature)}`;
};

/** What the signature of a request says on its own, before the name's record is asked. */
export type RequestSignature =
  | { kind: 'unsigned' }
  | { kind: 'malformed' }
  /** The signature verifies for this name over the request as it is. */
  | { kind: 'valid'; alias: string; key: string }
  /** The request was changed after it was signed, or the signature is bad. */
  | { kind: 'invalid'; alias: string }
  /** The signature is for another name than the request's label. */
  | { kind: 'wrong-name'; alias: string }
  /** The signed name holds a hidden character or a letter of another alphabet: blocked before any lookup or key check. */
  | { kind: 'lookalike'; alias: string; reason: LookalikeReason };

/**
 * Reads and verifies the signature in a request's fragment. `labelAlias` is
 * the ZNS name the request's label claims, if any: a signature must be for
 * that same name.
 */
export const checkRequestSignature = (
  uri: string,
  labelAlias: string | undefined,
): RequestSignature => {
  const hash = uri.indexOf('#');
  if (hash < 0) {
    return { kind: 'unsigned' };
  }
  const fragment = uri.slice(hash + 1);
  const prefix = `${FRAGMENT_KEY}=`;
  if (!fragment.startsWith(prefix)) {
    return { kind: 'unsigned' };
  }
  const parts = fragment.slice(prefix.length).split('.');
  if (parts.length < 4 || parts[0] !== VERSION) {
    return { kind: 'malformed' };
  }
  const signature = parts[parts.length - 1];
  const key = parts[parts.length - 2];
  const alias = parts.slice(1, -2).join('.');
  let shown = alias;
  try {
    shown = decodeURIComponent(alias);
  } catch {
    return { kind: 'malformed' };
  }
  const reason = lookalikeReason(shown);
  if (reason) {
    return { kind: 'lookalike', alias: shown, reason };
  }
  if (
    !NAME.test(alias) ||
    !B64URL.test(key) ||
    !B64URL.test(signature) ||
    key.length !== 43 ||
    signature.length !== 86
  ) {
    return { kind: 'malformed' };
  }
  if (labelAlias !== alias) {
    return { kind: 'wrong-name', alias };
  }
  return verifyEd25519(
    requestSigningPayload(alias, uri.slice(0, hash)),
    b64urlToB64(signature),
    b64urlToB64(key),
  )
    ? { kind: 'valid', alias, key }
    : { kind: 'invalid', alias };
};

/** The chip Send shows for a scanned or pasted request. */
export type RequestSigChip =
  | { kind: 'none' }
  | { kind: 'unsigned' }
  /** Signed, and the name's record has not answered yet. */
  | { kind: 'pending'; alias: string }
  | { kind: 'signed'; alias: string }
  | { kind: 'mismatch'; alias: string };

/** The chip from the request's signature and the check of its name against the ZNS record. */
export const requestSigChip = (
  signature: RequestSignature | undefined,
  label: QrLabelCheck,
): RequestSigChip => {
  if (!signature) {
    return { kind: 'none' };
  }
  switch (signature.kind) {
    case 'unsigned':
      return { kind: 'unsigned' };
    case 'malformed':
      return {
        kind: 'mismatch',
        alias: label.kind === 'lookalike' ? label.label : 'alias' in label ? label.alias : '',
      };
    case 'invalid':
    case 'wrong-name':
    case 'lookalike':
      return { kind: 'mismatch', alias: signature.alias };
    case 'valid':
      switch (label.kind) {
        case 'match':
          return { kind: 'signed', alias: signature.alias };
        case 'mismatch':
        case 'nobody':
        case 'lookalike':
          return { kind: 'mismatch', alias: signature.alias };
        default:
          return { kind: 'pending', alias: signature.alias };
      }
  }
};

/** A request whose signature does not match its name holds Review with no way past. */
export const requestSigBlocks = (chip: RequestSigChip): boolean =>
  chip.kind === 'mismatch';
