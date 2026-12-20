import { AddressBookFileClass, GlobalConst } from '@app/AppState';
import { znsName } from './znsName';

const BARE_NAME = /^[a-z0-9]{1,62}$/;
/** Characters that draw nothing on their own: format and control characters and combining marks. */
const INVISIBLE = /[\p{Cf}\p{Cc}\p{Mn}\p{Me}]/gu;

/** Letter groups that read alike in a ZNS name, each with the letter it stands for. */
const LOOKALIKES: [RegExp, string][] = [
  [/rn/g, 'm'],
  [/vv/g, 'w'],
  [/0/g, 'o'],
  [/[1i]/g, 'l'],
];

/** What a typed name has in common with the names the user already knows. */
export type Confusable =
  { kind: 'confusable'; known: string } | { kind: 'distinct' };

/** The form of a bare ZNS name with each look-alike group folded into one letter. */
export const skeleton = (name: string): string =>
  LOOKALIKES.reduce(
    (folded, [group, letter]) => folded.replace(group, letter),
    name.toLowerCase(),
  );

/**
 * The bare names the user already knows: Zcash address book labels that are ZNS
 * names with or without their suffix, the ZNS names entries were saved from, and the names of past ZNS
 * payments.
 */
export const knownNames = (
  book: AddressBookFileClass[],
  paid: string[],
): string[] => {
  const names = new Set<string>(paid);
  for (const entry of book) {
    if (entry.own || entry.swapChain !== GlobalConst.zecSwapChain) {
      continue;
    }
    // A saved name reads as it does without its hidden characters.
    const label = entry.label.replace(INVISIBLE, '').trim().toLowerCase();
    const labelled = BARE_NAME.test(label) ? label : znsName(label);
    if (labelled) {
      names.add(labelled);
    }
    const alias = entry.znsAlias && znsName(entry.znsAlias);
    if (alias) {
      names.add(alias);
    }
  }
  return [...names];
};

/** Finds a known name that reads like `name` and differs from it. */
export const confusableWith = (name: string, known: string[]): Confusable => {
  const typed = name.toLowerCase();
  if (known.includes(typed)) {
    return { kind: 'distinct' };
  }
  const folded = skeleton(typed);
  const twin = known.find(other => skeleton(other) === folded);
  return twin ? { kind: 'confusable', known: twin } : { kind: 'distinct' };
};

/** Letters of other alphabets that are drawn like a Latin letter, with that letter. */
export const HOMOGLYPHS: Record<string, string> = {
  а: 'a',
  в: 'b',
  е: 'e',
  ё: 'e',
  к: 'k',
  м: 'm',
  н: 'h',
  о: 'o',
  р: 'p',
  с: 'c',
  т: 't',
  у: 'y',
  х: 'x',
  і: 'i',
  ї: 'i',
  ј: 'j',
  ѕ: 's',
  һ: 'h',
  ԁ: 'd',
  ԛ: 'q',
  ԝ: 'w',
  ӏ: 'l',
  ү: 'y',
  ә: 'e',
  ө: 'o',
  α: 'a',
  β: 'b',
  ε: 'e',
  η: 'n',
  ι: 'i',
  κ: 'k',
  ν: 'v',
  ο: 'o',
  ρ: 'p',
  τ: 't',
  υ: 'u',
  χ: 'x',
  ω: 'w',
  ı: 'i',
  ɑ: 'a',
  ɡ: 'g',
};
const HIDDEN =
  /[\p{Cf}\p{Cc}\p{Mn}\p{Me}\p{Z}\u115f\u1160\u3164\uffa0\u180e]/gu;
const SUFFIX = /\.(?:zcash|zec)$/;

/** The bare Latin name `text` is drawn as: hidden characters dropped, wide forms and look-alike letters of other alphabets mapped to a-z. */
const drawnAs = (text: string): string =>
  [...text.normalize('NFKC').toLowerCase().replace(HIDDEN, '')]
    .map(ch => HOMOGLYPHS[ch] ?? ch)
    .join('')
    .replace(/\.$/, '')
    .replace(SUFFIX, '');

/**
 * The known name that `text`, a typed name or a request label, is drawn
 * like without being it, or undefined. Local only: it compares against
 * names the user saved or paid.
 */
export const contactTwin = (
  text: string,
  known: string[],
): string | undefined => {
  const drawn = drawnAs(text);
  if (!BARE_NAME.test(drawn)) {
    return undefined;
  }
  const exact = text
    .trim()
    .toLowerCase()
    .replace(/\.$/, '')
    .replace(SUFFIX, '');
  if (known.includes(exact)) {
    return undefined;
  }
  const folded = skeleton(drawn);
  return known.find(name => skeleton(name) === folded);
};
