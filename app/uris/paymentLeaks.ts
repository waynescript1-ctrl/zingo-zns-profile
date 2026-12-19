import type { LookupRoute } from './lookupTransport';
import type { ZcashMeLookup } from './zcashMeProfile';

/** One thing a payment shows to someone outside the wallet. */
export type PaymentLeak =
  'transparent' | 'memo-dropped' | 'name-clearnet' | 'profile-clearnet';

/** The route of each lookup the review rests on, absent for a lookup that never ran. */
export type ReviewLookups = { name?: LookupRoute; profile?: LookupRoute };

/** Whether `address` is a transparent address, `t…` or `tex…` on either network. */
export const isTransparentAddress = (address: string): boolean =>
  /^t/i.test(address);

/** The route that carried a Zcash.me lookup, given the route lookups take now. */
export const profileRouteOf = (
  lookup: ZcashMeLookup,
  current: LookupRoute,
): LookupRoute => {
  if (lookup.kind === 'profile') {
    return lookup.profile.via === 'nym' ? 'nym' : 'clearnet';
  }
  return lookup.kind === 'mixnet' ? 'nym' : current;
};

/** What a payment to `to` shows, in the order the review lists it. */
export const paymentLeaks = ({
  to,
  memo,
  lookups,
}: {
  to: string;
  /** The user wrote a memo or asked to include their address in one. */
  memo: boolean;
  lookups: ReviewLookups;
}): PaymentLeak[] => {
  const leaks: PaymentLeak[] = [];
  if (isTransparentAddress(to)) {
    leaks.push('transparent');
    if (memo) {
      leaks.push('memo-dropped');
    }
  }
  if (lookups.name === 'clearnet') {
    leaks.push('name-clearnet');
  }
  if (lookups.profile === 'clearnet') {
    leaks.push('profile-clearnet');
  }
  return leaks;
};
