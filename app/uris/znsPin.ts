import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';

// Trust on first use for ZNS names. After each completed payment to a name,
// the wallet keeps a fingerprint of the address paid under the name. A later
// review compares the address ZNS gives now with the fingerprint.

/** Address fingerprints by bare ZNS name. */
export type ZnsPins = Record<string, string>;

/** What the review shows about the address a ZNS name had at the last payment. */
export type ZnsPinCheck =
  { kind: 'unpinned' } | { kind: 'same' } | { kind: 'changed'; name: string };

/** The first 32 hex digits of the SHA-256 of `address`. */
export const pinFingerprint = (address: string): string =>
  bytesToHex(sha256(utf8ToBytes(address))).slice(0, 32);

/** Compares the address a payment goes to with the pin of `name`. */
export const pinCheckFor = (
  pins: ZnsPins,
  name: string,
  address: string,
): ZnsPinCheck => {
  const pin = Object.prototype.hasOwnProperty.call(pins, name)
    ? pins[name]
    : undefined;
  if (pin === undefined) {
    return { kind: 'unpinned' };
  }
  return pin === pinFingerprint(address)
    ? { kind: 'same' }
    : { kind: 'changed', name };
};
