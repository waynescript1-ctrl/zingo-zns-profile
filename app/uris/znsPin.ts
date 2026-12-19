import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';

import type { ZnsRegistration } from './znsRpc';

// Trust on first use for ZNS names. After each completed payment to a name,
// the wallet keeps a fingerprint of the address paid under the name and the
// registration the indexer named then. A later review compares both with what
// ZNS gives now.

/** What the wallet kept of a name at the last payment to it. */
export type ZnsPin = {
  fingerprint: string;
  /** Absent in pins written before registrations were kept. */
  registration?: ZnsRegistration;
};

/** Pins by bare ZNS name. */
export type ZnsPins = Record<string, ZnsPin>;

/** What the review shows about a ZNS name against its last payment. */
export type ZnsPinCheck =
  | { kind: 'unpinned' }
  | { kind: 'same' }
  | { kind: 'changed'; name: string }
  /** `moved` is set when the address changed too. */
  | { kind: 'reregistered'; name: string; moved: boolean }
  /** The pin holds a registration and ZNS gave none to compare it with. */
  | { kind: 'unread'; name: string; moved: boolean };

/** The first 32 hex digits of the SHA-256 of `address`. */
export const pinFingerprint = (address: string): string =>
  bytesToHex(sha256(utf8ToBytes(address))).slice(0, 32);

/** The pin of a payment to `address` under `registration`. */
export const pinOf = (
  address: string,
  registration?: ZnsRegistration,
): ZnsPin =>
  registration
    ? { fingerprint: pinFingerprint(address), registration }
    : { fingerprint: pinFingerprint(address) };

/**
 * Compares the address and the registration a payment goes to with the pin
 * of `name`, `unread` when the lookup could not read the registration.
 */
export const pinCheckFor = (
  pins: ZnsPins,
  name: string,
  address: string,
  registration?: ZnsRegistration,
  unread = false,
): ZnsPinCheck => {
  const pin = Object.prototype.hasOwnProperty.call(pins, name)
    ? pins[name]
    : undefined;
  if (pin === undefined) {
    return { kind: 'unpinned' };
  }
  const moved = pin.fingerprint !== pinFingerprint(address);
  if (
    pin.registration &&
    registration &&
    pin.registration.txid !== registration.txid
  ) {
    return { kind: 'reregistered', name, moved };
  }
  if (pin.registration && !registration && unread) {
    return { kind: 'unread', name, moved };
  }
  return moved ? { kind: 'changed', name } : { kind: 'same' };
};
