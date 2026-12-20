import {
  AddressBookFileClass,
  ChainNameEnum,
  GlobalConst,
} from '@app/AppState';
import { resolveZnsName, ZnsResolution } from './resolveZnsName';
import { isSameZnsAlias } from './znsName';
import { currentLookupRoute } from './lookupRoute';
import { NYM_TIMEOUT_MS } from './lookupTransport';
import type { ZnsRegistration } from './znsRpc';

/** The wait for a clearnet answer before the payment goes unchecked. */
const RECHECK_TIMEOUT_MS = 8000;
/** The wait for a mixnet answer, the route deadline and 3 s. */
const NYM_RECHECK_TIMEOUT_MS = NYM_TIMEOUT_MS + 3000;

/** The route and the registration of an answer that named an address. */
type ZnsFound = {
  via?: 'nym';
  registration?: ZnsRegistration;
  registrationUnread?: true;
};

/** What the lookup right before a payment found for its recipient. */
export type ZnsCheck =
  /** The recipient is no contact saved from a name. */
  | { kind: 'none' }
  /** The name points to `address`, the address the contact holds. */
  | ({ kind: 'current'; alias: string; address: string } & ZnsFound)
  /** The owner pointed the name from `previous` to `address`. */
  | ({
      kind: 'changed';
      alias: string;
      previous: string;
      address: string;
    } & ZnsFound)
  /** The resolver did not answer: the payment goes to the address shown. */
  | { kind: 'unchecked'; alias: string }
  /** Nobody holds the name any more: the payment does not go ahead. */
  | { kind: 'gone'; alias: string }
  /** The name's record carried a signature that did not verify: the payment does not go ahead. */
  | { kind: 'refused'; alias: string }
  /** A typed name with no contact points to `address` now: the review waits. */
  | ({ kind: 'moved'; alias: string; address: string } & ZnsFound);

/**
 * The contact saved from a ZNS name that a payment to `to` reaches: by the
 * name the recipient was resolved from, or, with no typed name, by the
 * address the contact holds. A typed name never borrows the contact of
 * another name that happens to hold the same address.
 */
export const znsContactFor = (
  to: string,
  znsAlias: string,
  book: AddressBookFileClass[],
  chain: ChainNameEnum,
): AddressBookFileClass | undefined =>
  book.find(
    entry =>
      entry.chain === chain &&
      entry.swapChain === GlobalConst.zecSwapChain &&
      !!entry.znsAlias &&
      (znsAlias
        ? isSameZnsAlias(entry.znsAlias, znsAlias)
        : entry.address === to),
  );

/**
 * Resolves again, past the cache and within 8 s (33 s over the mixnet), the name of the contact a
 * payment to `to` reaches, or else the typed name `znsAlias`, and compares the answer with `to`.
 */
export const recheckZnsContact = async (
  to: string,
  znsAlias: string,
  book: AddressBookFileClass[],
  chain: ChainNameEnum,
  resolve: (alias: string) => Promise<ZnsResolution> = alias =>
    resolveZnsName(alias, chain, { fresh: true }),
): Promise<ZnsCheck> => {
  const contact = znsContactFor(to, znsAlias, book, chain);
  const alias = contact?.znsAlias || znsAlias;
  if (!alias) {
    return { kind: 'none' };
  }
  const saved = contact?.znsAlias ? contact.address : to;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<'late'>(done => {
    timer = setTimeout(
      () => done('late'),
      currentLookupRoute() === 'nym'
        ? NYM_RECHECK_TIMEOUT_MS
        : RECHECK_TIMEOUT_MS,
    );
  });
  const answer = await Promise.race([resolve(alias), late]);
  clearTimeout(timer);
  if (answer === 'late') {
    return { kind: 'unchecked', alias };
  }
  if (answer.ok) {
    const found: ZnsFound = {
      ...(answer.via ? { via: answer.via } : {}),
      ...(answer.registration ? { registration: answer.registration } : {}),
      ...(answer.registrationUnread ? { registrationUnread: true } : {}),
    };
    if (answer.address === saved) {
      return { kind: 'current', alias, address: answer.address, ...found };
    }
    return contact?.znsAlias
      ? {
          kind: 'changed',
          alias,
          previous: saved,
          address: answer.address,
          ...found,
        }
      : { kind: 'moved', alias, address: answer.address, ...found };
  }
  return answer.reason === 'not-found'
    ? { kind: 'gone', alias }
    : answer.reason === 'bad-signature'
      ? { kind: 'refused', alias }
      : { kind: 'unchecked', alias };
};
