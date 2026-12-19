import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';

/** How long a copied address is remembered, as its hash only. */
export const COPY_WATCH_MS = 60 * 1000;

/** A Zcash address as the app copies it. */
const ADDRESS =
  /^(?:u1|utest1|uregtest1|zs1|ztestsapling1|zregtestsapling1|t1|t3|tm|tex1)[0-9a-z]{20,}$/i;
/** A paste that grows the field by this many characters at once. */
const PASTE_CHARS = 20;

/** The last address this app copied: its SHA-256 and when, never the address. */
let lastCopy: { hash: string; at: number } | undefined;

const hashOf = (address: string): string =>
  bytesToHex(sha256(utf8ToBytes(address)));

/**
 * How many characters of `after` are new: those outside the longest common
 * start and end with `before`. A paste over an address already in the field
 * counts in full, though the length stays the same.
 */
const changedChars = (before: string, after: string): number => {
  let start = 0;
  while (
    start < before.length &&
    start < after.length &&
    before[start] === after[start]
  ) {
    start += 1;
  }
  let end = 0;
  while (
    end < before.length - start &&
    end < after.length - start &&
    before[before.length - 1 - end] === after[after.length - 1 - end]
  ) {
    end += 1;
  }
  return after.length - start - end;
};

/** The address a pasted text pays: the text itself, or the address of a `zcash:` request. */
const addressIn = (text: string): string => {
  const trimmed = text.trim();
  const uri = /^zcash:([^?]*)/i.exec(trimmed);
  return uri ? uri[1] : trimmed;
};

/** Remembers the hash of `text` for a minute when it is an address; any other copy forgets the last one. */
export const noteCopy = (text: string, now: number = Date.now()): void => {
  const address = text.trim();
  lastCopy = ADDRESS.test(address)
    ? { hash: hashOf(address), at: now }
    : undefined;
};

/** What the watch holds, for tests: never more than a hash and a time. */
export const copyWatchState = (): { hash: string; at: number } | undefined =>
  lastCopy && { ...lastCopy };

/** Forgets the last copy. */
export const forgetCopy = (): void => {
  lastCopy = undefined;
};

/**
 * The address a paste put in To when it is not the address this app copied
 * in the last minute, or undefined: no recent copy, not a paste, not an
 * address, or the same address.
 */
export const swappedPaste = (
  before: string,
  after: string,
  now: number = Date.now(),
): string | undefined => {
  if (!lastCopy || now - lastCopy.at > COPY_WATCH_MS || now < lastCopy.at) {
    return undefined;
  }
  if (changedChars(before, after) < PASTE_CHARS) {
    return undefined;
  }
  const address = addressIn(after);
  if (!ADDRESS.test(address) || hashOf(address) === lastCopy.hash) {
    return undefined;
  }
  return address;
};

type Clipboard = { setString: (text: string) => void };
const watched = new WeakSet<Clipboard>();

/** Makes every in-app copy to `clipboard` pass through noteCopy, once. */
export const watchCopies = (clipboard: Clipboard): void => {
  if (watched.has(clipboard)) {
    return;
  }
  watched.add(clipboard);
  const setString = clipboard.setString.bind(clipboard);
  clipboard.setString = (text: string) => {
    setString(text);
    try {
      noteCopy(text);
    } catch {
      // The watch never breaks a copy.
    }
  };
};
