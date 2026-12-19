import { AddressBookFileClass, GlobalConst } from '@app/AppState';
import { znsName } from './znsName';

const BARE_NAME = /^[a-z0-9]{1,62}$/;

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
 * names, the ZNS names entries were saved from, and the names of past ZNS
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
    const label = entry.label.trim().toLowerCase();
    if (BARE_NAME.test(label)) {
      names.add(label);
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
