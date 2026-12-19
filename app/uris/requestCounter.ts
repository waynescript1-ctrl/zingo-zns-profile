// Counts the requests this app session sent to the ZNS indexer and to
// zcash.me, and how many went over Nym. Counts live in memory only and
// carry no name, address or time.

import type { LookupRoute } from './lookupTransport';

/** A service a name lookup reaches. */
export type CountedService = 'zns' | 'zcashme';

/** Requests sent to one service in this session, in all and over Nym. */
export type ServiceCount = { all: number; nym: number };

export type RequestCounts = Record<CountedService, ServiceCount>;

const empty = (): RequestCounts => ({
  zns: { all: 0, nym: 0 },
  zcashme: { all: 0, nym: 0 },
});

let counts: RequestCounts = empty();

/** Adds one request sent to `service` on `route`. */
export const countRequest = (
  service: CountedService,
  route: LookupRoute,
): void => {
  counts[service].all += 1;
  if (route === 'nym') {
    counts[service].nym += 1;
  }
};

/** The service a request URL reaches, undefined for any other host. */
export const serviceOfUrl = (url: string): CountedService | undefined => {
  if (/^https:\/\/light\.zcash\.me\//i.test(url)) {
    return 'zns';
  }
  if (/^https:\/\/zcash\.me\//i.test(url)) {
    return 'zcashme';
  }
  return undefined;
};

/** A copy of the counts so far. */
export const requestCounts = (): RequestCounts => ({
  zns: { ...counts.zns },
  zcashme: { ...counts.zcashme },
});

/** Sets every count back to zero. */
export const resetRequestCounts = (): void => {
  counts = empty();
};
