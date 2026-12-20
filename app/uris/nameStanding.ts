import { FRESH_BLOCKS } from './znsAge';
import type { PaidHistory } from './paidHistory';
import type { ZnsRegistration } from './znsRpc';

// The standing of a ZNS name, read from facts the wallet already has. The
// ZNS indexer reports the registration txid and height. The wallet's chain
// tip comes from its lightwalletd server. Paid before and a changed holder
// come from this phone's records. Zcash.me reports its own verification.
// The wallet trusts the indexer for the registration and fetches no
// transaction to confirm it.

export const BLOCKS_PER_DAY = FRESH_BLOCKS;

export type StandingTier = 'day' | 'week' | 'month' | 'year' | 'unknown';

export type Evidence =
  | { what: 'registration'; txid: string; height: number; source: 'indexer' }
  | { what: 'paid-before'; count: number; source: 'phone' }
  | { what: 'holder-changed'; source: 'phone' }
  | { what: 'zcashme-verified'; source: 'zcash.me' };

export type NameStanding = {
  /** Whole days since the registration, absent without a registration and a tip. */
  days?: number;
  tier: StandingTier;
  evidence: Evidence[];
};

export type StandingInput = {
  registration?: ZnsRegistration;
  tip: number;
  paid?: PaidHistory;
  holderChanged?: boolean;
  zcashMeVerified?: boolean;
};

const blocksSince = (
  registration: ZnsRegistration | undefined,
  tip: number,
): number | undefined =>
  registration && Number.isSafeInteger(tip) && tip > 0
    ? Math.max(tip - registration.height, 0)
    : undefined;

/** The tier of a registration `blocks` old. */
export const tierOf = (blocks: number | undefined): StandingTier =>
  blocks === undefined
    ? 'unknown'
    : blocks < BLOCKS_PER_DAY
      ? 'day'
      : blocks < 30 * BLOCKS_PER_DAY
        ? 'week'
        : blocks < 365 * BLOCKS_PER_DAY
          ? 'month'
          : 'year';

/** The standing of a name with each fact and where it came from. */
export const nameStanding = (input: StandingInput): NameStanding => {
  const blocks = blocksSince(input.registration, input.tip);
  const evidence: Evidence[] = [];
  if (input.registration) {
    evidence.push({
      what: 'registration',
      txid: input.registration.txid,
      height: input.registration.height,
      source: 'indexer',
    });
  }
  if (input.paid?.kind === 'same') {
    evidence.push({
      what: 'paid-before',
      count: input.paid.count,
      source: 'phone',
    });
  }
  if (input.holderChanged || input.paid?.kind === 'other') {
    evidence.push({ what: 'holder-changed', source: 'phone' });
  }
  if (input.zcashMeVerified) {
    evidence.push({ what: 'zcashme-verified', source: 'zcash.me' });
  }
  return {
    ...(blocks === undefined
      ? {}
      : { days: Math.floor(blocks / BLOCKS_PER_DAY) }),
    tier: tierOf(blocks),
    evidence,
  };
};

/** A group rule: registered at or below `maxHeight`, and at least `minBlocks` old. */
export type MembershipRule = { maxHeight?: number; minBlocks?: number };

export type Membership =
  | { kind: 'member'; height: number }
  | {
      kind: 'outside';
      why: 'no-registration' | 'no-tip' | 'registered-after' | 'too-new';
    };

/**
 * Whether the current registration of a name meets `rule`. A sold or
 * re-registered name carries a new height and loses an early-member rule.
 */
export const membershipOf = (
  registration: ZnsRegistration | undefined,
  tip: number,
  rule: MembershipRule,
): Membership => {
  if (!registration) {
    return { kind: 'outside', why: 'no-registration' };
  }
  if (rule.maxHeight !== undefined && registration.height > rule.maxHeight) {
    return { kind: 'outside', why: 'registered-after' };
  }
  if (rule.minBlocks !== undefined) {
    const blocks = blocksSince(registration, tip);
    if (blocks === undefined) {
      return { kind: 'outside', why: 'no-tip' };
    }
    if (blocks < rule.minBlocks) {
      return { kind: 'outside', why: 'too-new' };
    }
  }
  return { kind: 'member', height: registration.height };
};
