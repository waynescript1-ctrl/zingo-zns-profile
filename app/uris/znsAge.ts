import type { Confusable } from './confusable';
import type { ZnsRegistration } from './znsRpc';

/** About one day of Zcash blocks at 75 seconds each. */
export const FRESH_BLOCKS = 1152;

/** How old the registration behind a ZNS name is against the chain tip. */
export type ZnsAge =
  | { kind: 'fresh'; blocks: number }
  | { kind: 'settled' }
  /** A registration came with no usable chain tip to date it against. */
  | { kind: 'no-tip' }
  | { kind: 'unknown' };

/**
 * The age of `registration` at chain tip `tip`, fresh within one day of
 * blocks or above the tip, no-tip without a usable tip, unknown without a registration.
 */
export const registrationAge = (
  registration: ZnsRegistration | undefined,
  tip: number,
): ZnsAge => {
  if (!registration) {
    return { kind: 'unknown' };
  }
  if (!Number.isSafeInteger(tip) || tip <= 0) {
    return { kind: 'no-tip' };
  }
  const blocks = tip - registration.height;
  return blocks < FRESH_BLOCKS
    ? { kind: 'fresh', blocks: Math.max(blocks, 0) }
    : { kind: 'settled' };
};

/** What the review shows about a recently registered recipient name. */
export type ZnsFreshCheck =
  | { kind: 'none' }
  | { kind: 'fresh'; name: string }
  /** The fresh name also reads like `known`, a name the user saved or paid. */
  | { kind: 'fresh-lookalike'; name: string; known: string }
  /** The name has a registration whose age the wallet could not compute. */
  | { kind: 'age-unknown'; name: string };

/** The review check of `name` from its age and its look-alike match. */
export const freshCheckFor = (
  name: string,
  age: ZnsAge,
  twin: Confusable,
): ZnsFreshCheck =>
  age.kind === 'no-tip'
    ? { kind: 'age-unknown', name }
    : age.kind !== 'fresh'
      ? { kind: 'none' }
      : twin.kind === 'confusable'
        ? { kind: 'fresh-lookalike', name, known: twin.known }
        : { kind: 'fresh', name };

/** Whole minutes from `at` to `now`, undefined under one minute or without `at`. */
export const minutesSince = (
  at: number | undefined,
  now: number,
): number | undefined => {
  if (at === undefined) {
    return undefined;
  }
  const minutes = Math.floor((now - at) / 60_000);
  return minutes >= 1 ? minutes : undefined;
};
