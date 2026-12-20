import type { NameSelfCheck } from './nameSelfCheck';
import { znsName } from './znsName';

/** The user's ZNS name that the last Check my name found on a wallet address. */
export type OwnName =
  { kind: 'none' } | { kind: 'own-name'; alias: string; address: string };

/** A plain ZNS name in lower case: what a request label may carry. */
const PLAIN = /^[a-z0-9]{1,62}$/;

/** The own name a completed Check my name proves, `none` when ZNS gave another answer or the username is not a plain ZNS name. */
export const ownNameOf = (check: NameSelfCheck): OwnName =>
  check.kind === 'checked' &&
  check.zns.kind === 'here' &&
  PLAIN.test(check.username) &&
  znsName(`${check.username}.zcash`) === check.username
    ? {
        kind: 'own-name',
        alias: `${check.username}.zcash`,
        address: check.zns.address,
      }
    : { kind: 'none' };

/** The alias of `own` when it names `address`, else undefined. */
export const ownAliasFor = (
  own: OwnName,
  address: string,
): string | undefined =>
  own.kind === 'own-name' && own.address === address ? own.alias : undefined;

/** The ZIP-321 request for `address` with `alias` as its label. */
export const nameRequestUri = (address: string, alias: string): string =>
  `zcash:${address}?label=${encodeURIComponent(alias)}`;

/** The zcash: link Share my name sends: `address` with the own name as a .zec label, undefined unless `own` names `address`. */
export const nameShareUri = (
  own: OwnName,
  address: string,
): string | undefined => {
  const alias = ownAliasFor(own, address);
  return alias
    ? nameRequestUri(address, alias.replace(/\.zcash$/, '.zec'))
    : undefined;
};
