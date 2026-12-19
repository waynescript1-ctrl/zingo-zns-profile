import { sha256 } from '@noble/hashes/sha2.js';
import { utf8ToBytes } from '@noble/hashes/utils.js';

import { WORDS_EN, WORDS_KK, WORDS_RU } from './addressWordLists';

// Four words name an address for a check by voice. Each word is one byte of
// the SHA-256 of the address, 32 bits in all.

/** A language with a word list of its own. */
export type WordLanguage = 'en' | 'ru' | 'kk';

const lists: Record<WordLanguage, readonly string[]> = {
  en: WORDS_EN,
  ru: WORDS_RU,
  kk: WORDS_KK,
};

/** A bech32 or bech32m string in lower case: Sapling, unified and TEX addresses. */
const BECH32 = /^[a-z0-9]+1[02-9ac-hj-np-z]+$/;

/** The word list of an app language, English for a language without one. */
export const wordLanguage = (language: string): WordLanguage =>
  language === 'ru' || language === 'kk' ? language : 'en';

/** The address trimmed, and in lower case when it is bech32 written in one case. */
export const wordForm = (address: string): string => {
  const trimmed = address.trim();
  const lower = trimmed.toLowerCase();
  const oneCase = trimmed === lower || trimmed === trimmed.toUpperCase();
  return oneCase && BECH32.test(lower) ? lower : trimmed;
};

/** The four words of `address` in the word list of `language`. */
export const addressWords = (address: string, language: string): string[] => {
  const list = lists[wordLanguage(language)];
  return Array.from(sha256(utf8ToBytes(wordForm(address))).slice(0, 4)).map(
    byte => list[byte],
  );
};
