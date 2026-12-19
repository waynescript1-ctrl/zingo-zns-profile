import type { SentZcashMe } from '@app/services/ZcashMeSentImpl';
import { zcashMeCheckFor, zcashMeUsername } from './zcashMeProfile';
import type { ZcashMeLookup } from './zcashMeProfile';
import { znsName } from './znsName';

/** The last known Zcash.me outcome for the ZNS name of a contact. */
export type ContactZcashMe =
  | { kind: 'no-name' }
  | {
      kind:
        | 'verified'
        | 'unverified'
        | 'other-address'
        | 'none'
        | 'no-answer'
        | 'mixnet';
      username: string;
      when: 'now';
    }
  | { kind: SentZcashMe['kind']; username: string; when: 'payment' }
  | { kind: 'unchecked'; username: string; when: 'never' };

type Known = {
  alias: string | undefined;
  address: string;
  cached?: ZcashMeLookup;
  sent?: SentZcashMe;
};

/** Picks the lookup of this session first, then the record of the last payment. */
export const contactZcashMe = ({
  alias,
  address,
  cached,
  sent,
}: Known): ContactZcashMe => {
  const zns = znsName(alias ?? '');
  const username = zns ? zcashMeUsername(zns) : undefined;
  if (!username) {
    return { kind: 'no-name' };
  }
  if (cached) {
    const check = zcashMeCheckFor(username, cached, address);
    return {
      kind:
        check.kind !== 'unchecked'
          ? check.kind
          : check.mixnet
            ? 'mixnet'
            : 'no-answer',
      username,
      when: 'now',
    };
  }
  if (sent) {
    return { kind: sent.kind, username: sent.username, when: 'payment' };
  }
  return { kind: 'unchecked', username, when: 'never' };
};
