import { parseTypedName } from './znsName';

/** A name a memo mentions: a plain ZNS name, or one with letters from another alphabet or hidden characters. */
export type MemoMention =
  { kind: 'name'; alias: string } | { kind: 'lookalike'; text: string };

/** Words split only on ASCII spaces and punctuation, so hidden or wide spaces stay inside the word they hide in. */
const WORD = /[^ \t\n\r,;:!?()<>"'`[\]{}]+/g;
const SUFFIX = /[.\uff0e\u3002\uff61](?:zcash|zec)\.?$/i;
const WIDE_DOTS = /[\uff0e\u3002\uff61]/g;
const NON_ASCII = /[^ -~]/;
const BIDI = /[\u200e\u200f\u202a-\u202e\u2066-\u2069]/;
const HIDDEN =
  /[\p{Cf}\p{Cc}\p{Mn}\p{Me}\p{Z}\u115f\u1160\u3164\uffa0\u180e]/gu;
const ANY_SCRIPT_ALIAS = /^[\p{L}\p{N}]{1,62}\.(?:zcash|zec)\.?$/iu;
const MAX_MENTIONS = 3;

/** The text with each hidden character written as its code point, such as [U+200B]. */
export const visibleForm = (text: string): string =>
  text.replace(
    HIDDEN,
    ch =>
      `[U+${(ch.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, '0')}]`,
  );

/** True when the text holds a control, format, combining or space character that can hide inside an address. */
export const hasHiddenCharacters = (text: string): boolean =>
  new RegExp(HIDDEN.source, 'u').test(text);

/** The ZNS names a memo mentions, at most three, read locally and never looked up. */
export const memoNameMentions = (memo: string): MemoMention[] => {
  const mentions: MemoMention[] = [];
  const seen = new Set<string>();
  for (const word of memo.match(WORD) ?? []) {
    if (mentions.length >= MAX_MENTIONS) {
      break;
    }
    // A bidi control can show a word backwards, so its mirror is read too.
    const shown =
      BIDI.test(word) && !SUFFIX.test(word.replace(HIDDEN, ''))
        ? [...word].reverse().join('')
        : word;
    if (!SUFFIX.test(shown.replace(HIDDEN, ''))) {
      continue;
    }
    const typed = parseTypedName(shown);
    const mention: MemoMention | undefined =
      typed.kind === 'alias' && !NON_ASCII.test(shown)
        ? { kind: 'name', alias: typed.alias }
        : NON_ASCII.test(shown) &&
            ANY_SCRIPT_ALIAS.test(
              shown.replace(HIDDEN, '').replace(WIDE_DOTS, '.'),
            )
          ? { kind: 'lookalike', text: visibleForm(word) }
          : undefined;
    const key = mention?.kind === 'name' ? mention.alias : mention?.text;
    if (mention && key && !seen.has(key)) {
      seen.add(key);
      mentions.push(mention);
    }
  }
  return mentions;
};
