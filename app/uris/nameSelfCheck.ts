import { ChainNameEnum, ErrorKeyed } from '@app/AppState';
import { resolveZnsName, type ZnsResolution } from './resolveZnsName';
import { lookupZcashMe, zcashMeUsername } from './zcashMeProfile';
import type { ZcashMeLookup } from './zcashMeProfile';
import { cleaned, znsName } from './znsName';

// The owner of a name checks where ZNS and Zcash.me send payments to it.
// Each registry answers on its own, and each answer is compared with the
// addresses of the open wallet.

/** `mixnet`: private lookups are on and the request did not get through Nym. */
export type ZnsAnswer =
  /** `address` is the wallet address the name resolves to. */
  | { kind: 'here'; address: string }
  | { kind: 'elsewhere' }
  | { kind: 'not-found' }
  | { kind: 'no-answer' }
  | { kind: 'mixnet' };

export type ZcashMeAnswer =
  | { kind: 'here'; verified: boolean }
  | { kind: 'elsewhere' }
  | { kind: 'not-found' }
  | { kind: 'no-answer' }
  | { kind: 'mixnet' }
  | { kind: 'off' };

export type NameSelfCheck =
  | {
      kind: 'checked';
      username: string;
      zns: ZnsAnswer;
      zcashMe: ZcashMeAnswer;
    }
  | ErrorKeyed<'receive.checkname-invalid'>;

type Deps = {
  resolve: (alias: string) => Promise<ZnsResolution>;
  lookup: (username: string) => Promise<ZcashMeLookup>;
  isMine: (address: string) => Promise<boolean>;
  /** The user lets Zingo ask Zcash.me. */
  zcashMe: boolean;
};

/**
 * The Zcash.me username for a name cleaned as the Send field cleans it, and
 * the ZNS alias when the name also follows the ZNS rule.
 */
export const selfCheckNames = (
  text: string,
): { alias?: string; username: string } | undefined => {
  const username = zcashMeUsername(cleaned(text));
  if (!username) {
    return undefined;
  }
  const bare = znsName(`${username}.zcash`);
  return bare ? { alias: `${bare}.zcash`, username } : { username };
};

const znsAnswer = async (
  found: ZnsResolution,
  isMine: Deps['isMine'],
): Promise<ZnsAnswer> => {
  if (!found.ok) {
    return found.reason === 'not-found'
      ? { kind: 'not-found' }
      : found.reason === 'mixnet'
        ? { kind: 'mixnet' }
        : { kind: 'no-answer' };
  }
  return (await isMine(found.address))
    ? { kind: 'here', address: found.address }
    : { kind: 'elsewhere' };
};

const zcashMeAnswer = async (
  found: ZcashMeLookup,
  isMine: Deps['isMine'],
): Promise<ZcashMeAnswer> => {
  if (found.kind === 'not-found' || found.kind === 'mixnet') {
    return { kind: found.kind };
  }
  if (found.kind !== 'profile') {
    return { kind: 'no-answer' };
  }
  return (await isMine(found.profile.address))
    ? { kind: 'here', verified: found.profile.addressVerified }
    : { kind: 'elsewhere' };
};

/** Asks ZNS, and Zcash.me when the user allows it, where `text` points on mainnet, and compares both with the wallet. */
export const checkOwnName = async (
  text: string,
  {
    resolve = alias =>
      resolveZnsName(alias, ChainNameEnum.mainChainName, { fresh: true }),
    lookup = username => lookupZcashMe(username),
    isMine,
    zcashMe: zcashMeOn = true,
  }: Partial<Deps> & Pick<Deps, 'isMine'>,
): Promise<NameSelfCheck> => {
  const names = selfCheckNames(text);
  if (!names) {
    return { kind: 'error', errorKey: 'receive.checkname-invalid' };
  }
  const { alias, username } = names;
  const [zns, zcashMe] = await Promise.all([
    alias
      ? resolve(alias).then(found => znsAnswer(found, isMine))
      : Promise.resolve<ZnsAnswer>({ kind: 'not-found' }),
    zcashMeOn
      ? lookup(username).then(found => zcashMeAnswer(found, isMine))
      : Promise.resolve<ZcashMeAnswer>({ kind: 'off' }),
  ]);
  return { kind: 'checked', username, zns, zcashMe };
};

/** A shareable result of Check my name for a ZNS name on this wallet: the name, the Zcash.me answer and the chain height, with no address. */
export type NameProof = {
  name: string;
  zcashMe?: 'yes' | 'verified' | 'no' | 'unknown';
  height?: number;
};

/** The shareable result of a check that found the ZNS name on this wallet, at chain height `tip`. */
export const nameProofOf = (
  check: Extract<NameSelfCheck, { kind: 'checked' }>,
  tip: number,
): NameProof | undefined => {
  if (check.zns.kind !== 'here') {
    return undefined;
  }
  const zcashMe =
    check.zcashMe.kind === 'off'
      ? undefined
      : check.zcashMe.kind === 'here'
        ? check.zcashMe.verified
          ? 'verified'
          : 'yes'
        : check.zcashMe.kind === 'elsewhere' ||
            check.zcashMe.kind === 'not-found'
          ? 'no'
          : 'unknown';
  return {
    name: check.username,
    ...(zcashMe ? { zcashMe } : {}),
    ...(Number.isSafeInteger(tip) && tip > 0 ? { height: tip } : {}),
  };
};
