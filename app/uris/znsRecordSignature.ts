// Verifies the operator's Ed25519 signature, the Merkle proof and the registration memo of a ZNS name record, offline.

import * as ed from '@noble/ed25519';
import { blake2b } from '@noble/hashes/blake2.js';
import { sha512 } from '@noble/hashes/sha2.js';

ed.etc.sha512Sync = (...messages: Uint8Array[]) =>
  sha512(ed.etc.concatBytes(...messages));

/** A name record in the indexer's or the SDK's field names. */
export type ZnsRecord = {
  name?: unknown;
  address?: unknown;
  nonce?: unknown;
  signature?: unknown;
  last_action?: unknown;
  lastAction?: unknown;
  proof?: unknown;
};

export type SignatureCheck =
  | { kind: 'unsigned' }
  | { kind: 'noOperatorKey' }
  | { kind: 'operatorKeyChanged'; pinned: string; offered: string }
  | { kind: 'unknownAction'; action: string }
  | { kind: 'valid'; payload: string }
  | { kind: 'invalid'; payload: string };

export type ProofCheck =
  | { kind: 'noProof' }
  | { kind: 'malformed' }
  | { kind: 'matchesRoot'; root: string; height: number }
  | { kind: 'mismatch'; root: string };

export type MemoCheck =
  | { kind: 'signedClaim'; valid: boolean; name: string; address: string }
  | { kind: 'unsignedMintClaim'; name: string; address: string; term: string }
  | { kind: 'notAClaim' };

const text = (v: unknown): string | undefined =>
  typeof v === 'string' ? v : undefined;

const whole = (v: unknown): number | undefined => {
  const n = typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : v;
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= 0
    ? n
    : undefined;
};

const field = (o: unknown, key: string): unknown =>
  typeof o === 'object' && o ? Object.getOwnPropertyDescriptor(o, key)?.value : undefined;

/** Returns the record's last action in upper case, as the indexer stores it. */
export const actionOf = (record: ZnsRecord): string | undefined =>
  text(record.last_action ?? record.lastAction)?.toUpperCase();

/** Builds the text the operator signed for the record's last action, as `signing_payload` in the indexer does. */
export const recordSigningPayload = (record: ZnsRecord): string | undefined => {
  const name = text(record.name);
  const address = text(record.address);
  const action = actionOf(record);
  const nonce = whole(record.nonce);
  if (!name) {
    return undefined;
  }
  switch (action) {
    case 'CLAIM':
    case 'BUY':
      return address ? `${action}:${name}:${address}` : undefined;
    case 'UPDATE':
      return address && nonce !== undefined
        ? `UPDATE:${name}:${address}:${nonce}`
        : undefined;
    case 'DELIST':
    case 'RELEASE':
      return nonce !== undefined ? `${action}:${name}:${nonce}` : undefined;
    default:
      return undefined;
  }
};

const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

const fromBase64 = (b64: string): Uint8Array | undefined =>
  BASE64.test(b64) && b64.length % 4 === 0
    ? Uint8Array.from(globalThis.atob(b64), c => c.charCodeAt(0))
    : undefined;

/** Verifies a base64 Ed25519 signature over UTF-8 text with a base64 public key. */
export const verifyEd25519 = (
  message: string,
  signatureB64: string,
  publicKeyB64: string,
): boolean => {
  const signature = fromBase64(signatureB64);
  const publicKey = fromBase64(publicKeyB64);
  if (signature?.length !== 64 || publicKey?.length !== 32) {
    return false;
  }
  try {
    return ed.verify(signature, new TextEncoder().encode(message), publicKey);
  } catch {
    return false;
  }
};

/** Checks the record's signature against the pinned operator key, or else the key the indexer offers. */
export const checkRecordSignature = (
  record: ZnsRecord,
  keys: { offeredKey?: string; pinnedKey?: string },
): SignatureCheck => {
  const signature = text(record.signature);
  if (!signature) {
    return { kind: 'unsigned' };
  }
  const { offeredKey, pinnedKey } = keys;
  if (pinnedKey && offeredKey && pinnedKey !== offeredKey) {
    return { kind: 'operatorKeyChanged', pinned: pinnedKey, offered: offeredKey };
  }
  const key = pinnedKey ?? offeredKey;
  if (!key) {
    return { kind: 'noOperatorKey' };
  }
  const payload = recordSigningPayload(record);
  if (!payload) {
    return { kind: 'unknownAction', action: actionOf(record) ?? '' };
  }
  return verifyEd25519(payload, signature, key)
    ? { kind: 'valid', payload }
    : { kind: 'invalid', payload };
};

const encoder = new TextEncoder();
const LEAF_TAG = encoder.encode('ZNSv1:LEAF\0');
const NODE_TAG = encoder.encode('ZNSv1:NODE\0');
const SEP = new Uint8Array([0]);
const HEX32 = /^[0-9a-f]{64}$/;

const concat = (...parts: Uint8Array[]): Uint8Array => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};

const fromHex = (hex: string): Uint8Array =>
  Uint8Array.from(hex.match(/../g) ?? [], b => parseInt(b, 16));

const toHex = (bytes: Uint8Array): string =>
  Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');

const u64BE = (n: number): Uint8Array => {
  const out = new Uint8Array(8);
  new DataView(out.buffer).setBigUint64(0, BigInt(n));
  return out;
};

/** Hashes one record into a leaf, as `hash_leaf` in the indexer does. */
export const recordLeaf = (
  name: string,
  address: string,
  nonce: number,
  action: string,
): Uint8Array =>
  blake2b(
    concat(
      LEAF_TAG,
      encoder.encode(name),
      SEP,
      encoder.encode(address),
      SEP,
      u64BE(nonce),
      encoder.encode(action),
      SEP,
    ),
    { dkLen: 32 },
  );

/** Hashes two children into their parent node, as `hash_internal` in the indexer does. */
export const merkleNode = (left: Uint8Array, right: Uint8Array): Uint8Array =>
  blake2b(concat(NODE_TAG, left, right), { dkLen: 32 });

/** Folds the record's leaf up the sibling path of its proof and compares the result with the proof's root. */
export const checkRecordProof = (record: ZnsRecord): ProofCheck => {
  const proof = record.proof;
  if (proof === undefined) {
    return { kind: 'noProof' };
  }
  const name = text(record.name);
  const address = text(record.address);
  const action = actionOf(record);
  const nonce = whole(record.nonce);
  const index = whole(field(proof, 'index'));
  const height = whole(field(proof, 'height'));
  const root = text(field(proof, 'root'))?.toLowerCase();
  const path: unknown = field(proof, 'path');
  const siblings = Array.isArray(path)
    ? path.map(s => text(s)?.toLowerCase() ?? '')
    : [];
  if (
    !name ||
    !address ||
    !action ||
    nonce === undefined ||
    index === undefined ||
    height === undefined ||
    !root ||
    !HEX32.test(root) ||
    !Array.isArray(path) ||
    !siblings.every(s => HEX32.test(s))
  ) {
    return { kind: 'malformed' };
  }
  const top = siblings.reduce(
    ({ h, i }, s) => ({
      h: i % 2 === 0 ? merkleNode(h, fromHex(s)) : merkleNode(fromHex(s), h),
      i: Math.floor(i / 2),
    }),
    { h: recordLeaf(name, address, nonce, action), i: index },
  ).h;
  return toHex(top) === root
    ? { kind: 'matchesRoot', root, height }
    : { kind: 'mismatch', root };
};

const SIGNED_CLAIM =
  /^ZNS:CLAIM:([a-z0-9]{1,62}):([a-z0-9]+):([A-Za-z0-9+/]+={0,2})$/;
const MINT_CLAIM = /^ZNS:claim:(forever|\d+):([a-z0-9]{1,62}):([a-z0-9]+)$/;

/** Reads a registration memo and verifies its operator signature when the memo carries one. */
export const checkClaimMemo = (
  memo: string,
  operatorKey: string | undefined,
): MemoCheck => {
  const body = memo.replace(/\0+$/, '').trim();
  const signed = SIGNED_CLAIM.exec(body);
  if (signed) {
    const [, name, address, sig] = signed;
    return {
      kind: 'signedClaim',
      name,
      address,
      valid:
        !!operatorKey &&
        verifyEd25519(`CLAIM:${name}:${address}`, sig, operatorKey),
    };
  }
  const mint = MINT_CLAIM.exec(body);
  if (mint) {
    const [, term, name, address] = mint;
    return { kind: 'unsignedMintClaim', name, address, term };
  }
  return { kind: 'notAClaim' };
};
