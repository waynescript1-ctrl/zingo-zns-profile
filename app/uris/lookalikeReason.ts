// Why a typed or scanned name is not a ZNS name, said in one line the user can
// act on: which character it holds and what it looks like. Local only: the
// check runs on the text before any lookup and never reaches the network.

import { HOMOGLYPHS } from './confusable';
import { cleaned } from './znsName';

/** The alphabet a look-alike character comes from. */
export type Script = 'cyrillic' | 'greek' | 'latin' | 'other';

/** The first character that keeps a name from being a plain a–z, 0–9 name. */
export type LookalikeReason =
  /** A zero-width, joiner, byte-order or direction character between the letters. */
  | { kind: 'hidden'; code: string; mixed: Script[] }
  /** A letter of another alphabet drawn like a Latin letter. */
  | { kind: 'homoglyph'; char: string; script: Script; latin: string; mixed: Script[] }
  /** A full-width form of a Latin letter or digit. */
  | { kind: 'fullwidth'; char: string; latin: string; mixed: Script[] }
  /** A letter or digit outside a–z and 0–9 that looks like no Latin letter. */
  | { kind: 'foreign'; char: string; script: Script; mixed: Script[] };

/** Invisible characters: zero-width space and joiners, byte-order mark, direction marks, embeddings, overrides and isolates, soft hyphen, word joiner. */
const HIDDEN =
  /[\u00ad\u034f\u061c\u115f\u1160\u180e\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069\u3164\ufeff\uffa0\p{Cf}]/u;
const PLAIN = /[a-z0-9.-]/;
const FULLWIDTH_FIRST = 0xff01;
const FULLWIDTH_LAST = 0xff5e;
const FULLWIDTH_SHIFT = 0xfee0;

const scriptOf = (ch: string): Script => {
  if (/\p{Script=Cyrillic}/u.test(ch)) {
    return 'cyrillic';
  }
  if (/\p{Script=Greek}/u.test(ch)) {
    return 'greek';
  }
  if (/\p{Script=Latin}/u.test(ch)) {
    return 'latin';
  }
  return 'other';
};

const codePoint = (ch: string): string =>
  `U+${(ch.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, '0')}`;

/** The alphabets the letters of `text` come from, when there is more than one. */
const scriptsMixed = (text: string): Script[] => {
  const scripts = new Set<Script>();
  for (const ch of text) {
    if (/\p{L}/u.test(ch)) {
      scripts.add(scriptOf(ch));
    }
  }
  return scripts.size > 1 ? [...scripts] : [];
};

/**
 * Why `text` is blocked as a name, or null when it holds only a–z, 0–9,
 * dots and hyphens. Invisible characters at the very edges are dropped
 * first, as the field drops them.
 */
export const lookalikeReason = (text: string): LookalikeReason | null => {
  const typed = cleaned(text).toLowerCase();
  const mixed = scriptsMixed(typed);
  for (const ch of typed) {
    if (HIDDEN.test(ch)) {
      return { kind: 'hidden', code: codePoint(ch), mixed };
    }
  }
  for (const ch of typed) {
    if (PLAIN.test(ch)) {
      continue;
    }
    const code = ch.codePointAt(0) ?? 0;
    if (code >= FULLWIDTH_FIRST && code <= FULLWIDTH_LAST) {
      return {
        kind: 'fullwidth',
        char: ch,
        latin: String.fromCharCode(code - FULLWIDTH_SHIFT).toLowerCase(),
        mixed,
      };
    }
    const latin = HOMOGLYPHS[ch];
    if (latin) {
      return { kind: 'homoglyph', char: ch, script: scriptOf(ch), latin, mixed };
    }
    if (/[\p{L}\p{N}]/u.test(ch)) {
      return { kind: 'foreign', char: ch, script: scriptOf(ch), mixed };
    }
  }
  return null;
};

/** True when `text` must not be looked up as a name. */
export const isLookalikeName = (text: string): boolean =>
  lookalikeReason(text) !== null;

/** The sentence that names the character and says the name is blocked. */
export const lookalikeMessage = (
  reason: LookalikeReason,
  t: (key: string) => string,
): string => {
  const script = (s: Script) => t(`send.script-${s}`);
  let first: string;
  switch (reason.kind) {
    case 'hidden':
      first = t('send.lookalike-hidden').replace('{code}', reason.code);
      break;
    case 'homoglyph':
      first = t('send.lookalike-homoglyph')
        .replace('{script}', script(reason.script))
        .replace('{char}', reason.char)
        .replace('{latin}', reason.latin);
      break;
    case 'fullwidth':
      first = t('send.lookalike-fullwidth')
        .replace('{char}', reason.char)
        .replace('{latin}', reason.latin);
      break;
    case 'foreign':
      first = t('send.lookalike-foreign')
        .replace('{script}', script(reason.script))
        .replace('{char}', reason.char);
      break;
  }
  const mixed = reason.mixed.length
    ? ` ${t('send.lookalike-mixed').replace(
        '{scripts}',
        reason.mixed.map(script).join(' + '),
      )}`
    : '';
  return `${first}${mixed} ${t('send.lookalike-blocked')}`;
};
