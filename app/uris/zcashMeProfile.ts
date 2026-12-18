// The Zcash.me profile behind the ZNS name a payment goes to.
//
// Zcash.me usernames and ZNS names are two registries, and one name can
// belong to two people. The review compares the profile's address with the
// payment address and shows the outcome. The payment goes to the ZNS address.
//
// The lookup is a clearnet GET to zcash.me that carries the bare username,
// the trade-off resolveZnsName takes for the ZNS indexer. The address, the
// amount and the memo stay on the device.

const LOOKUP_URL = 'https://zcash.me/api/lookup/';
const LOOKUP_TIMEOUT_MS = 5000;
const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_LINKS = 4;
const USERNAME = /^[A-Za-z0-9_-]{1,62}$/;
const ZNS_SUFFIX = /\.(?:zcash|zec)$/i;

export type ZcashMeLink = { platform: string; label: string; url: string };

export type ZcashMeProfile = {
  username: string;
  displayName?: string;
  address: string;
  addressVerified: boolean;
  verifiedAt?: string;
  links: ZcashMeLink[];
};

export type ZcashMeLookup =
  | { kind: 'profile'; profile: ZcashMeProfile }
  | { kind: 'not-found' }
  | { kind: 'network' }
  | { kind: 'aborted' };

/** What the payment review shows about the Zcash.me profile of a ZNS name. */
export type ZcashMeCheck =
  | { kind: 'none' }
  | { kind: 'verified'; profile: ZcashMeProfile }
  | { kind: 'unverified'; profile: ZcashMeProfile }
  | { kind: 'other-address'; profile: ZcashMeProfile }
  | { kind: 'unchecked'; name: string };

type Fetch = (
  url: string,
  init: { signal: AbortSignal },
) => Promise<{ status: number; json: () => Promise<unknown> }>;

const field = (raw: unknown, max: number): string | undefined =>
  typeof raw === 'string' && raw.trim() !== ''
    ? raw.trim().slice(0, max)
    : undefined;

const linksOf = (raw: unknown): ZcashMeLink[] =>
  (Array.isArray(raw) ? raw : [])
    .flatMap(entry => {
      if (typeof entry !== 'object' || entry === null) {
        return [];
      }
      const { platform, label, url } = entry as Record<string, unknown>;
      const name = field(platform, 40);
      const href = field(url, 300);
      if (!name || !href || !/^https:\/\/[^\s/]+\.[^\s/]+/i.test(href)) {
        return [];
      }
      return [{ platform: name, label: field(label, 80) ?? name, url: href }];
    })
    .slice(0, MAX_LINKS);

/** Reads a lookup answer into a profile, or `network` when it is malformed. */
export const parseZcashMeProfile = (
  body: unknown,
  username: string,
): ZcashMeLookup => {
  if (typeof body !== 'object' || body === null) {
    return { kind: 'network' };
  }
  const b = body as Record<string, unknown>;
  const address = field(b.address, 1000);
  if (!address) {
    return { kind: 'network' };
  }
  return {
    kind: 'profile',
    profile: {
      username: field(b.username, 62) ?? username,
      displayName: field(b.display_name, 80),
      address,
      addressVerified: b.address_verified === true,
      verifiedAt: field(b.last_verified_at, 40),
      links: linksOf(b.links),
    },
  };
};

const ask = async (
  name: string,
  fetchImpl: Fetch,
  controller: AbortController,
): Promise<ZcashMeLookup> => {
  const timer = setTimeout(() => controller.abort(), LOOKUP_TIMEOUT_MS);
  try {
    const res = await fetchImpl(LOOKUP_URL + encodeURIComponent(name), {
      signal: controller.signal,
    });
    if (res.status === 404) {
      return { kind: 'not-found' };
    }
    if (res.status !== 200) {
      return { kind: 'network' };
    }
    return parseZcashMeProfile(await res.json(), name);
  } catch {
    return { kind: 'network' };
  } finally {
    clearTimeout(timer);
  }
};

/**
 * The Zcash.me username for a typed name or ZNS alias, or undefined when it
 * holds a character outside ASCII letters, digits, `_` and `-`.
 */
export const zcashMeUsername = (text: string): string | undefined => {
  const bare = text.trim().replace(ZNS_SUFFIX, '');
  return USERNAME.test(bare) ? bare.toLowerCase() : undefined;
};

type Entry = {
  lookup: Promise<ZcashMeLookup>;
  until: number;
  stop: AbortController;
  waiters: number;
};

/** Profiles and missing names by username for ten minutes, held in memory. */
const cache: Map<string, Entry> = new Map();

/** Forgets every cached lookup. */
export const clearZcashMeCache = (): void => cache.clear();

/** Cancels the request of an entry in flight once its last waiter leaves. */
const leave = (name: string, entry: Entry) => {
  entry.waiters -= 1;
  if (entry.waiters === 0 && entry.until === Infinity) {
    entry.stop.abort();
    if (cache.get(name) === entry) {
      cache.delete(name);
    }
  }
};

/** The answer of `entry`, or `aborted` when `signal` fires first. */
const join = (
  name: string,
  entry: Entry,
  signal?: AbortSignal,
): Promise<ZcashMeLookup> => {
  entry.waiters += 1;
  if (!signal) {
    return entry.lookup;
  }
  return new Promise(resolve => {
    const onAbort = () => {
      signal.removeEventListener('abort', onAbort);
      leave(name, entry);
      resolve({ kind: 'aborted' });
    };
    signal.addEventListener('abort', onAbort);
    entry.lookup.then(lookup => {
      signal.removeEventListener('abort', onAbort);
      resolve(lookup);
    });
  });
};

type LookupOptions = { fetchImpl?: Fetch; signal?: AbortSignal };

/**
 * Asks Zcash.me for the profile of `username` within 5 s, and never throws.
 * The request stops when every caller waiting on it has fired its `signal`.
 */
export const lookupZcashMe = (
  username: string,
  { fetchImpl = fetch, signal }: LookupOptions = {},
): Promise<ZcashMeLookup> => {
  const name = zcashMeUsername(username);
  if (!name) {
    return Promise.resolve({ kind: 'not-found' });
  }
  if (signal?.aborted) {
    return Promise.resolve({ kind: 'aborted' });
  }
  const hit = cache.get(name);
  if (hit && hit.until > Date.now()) {
    return join(name, hit, signal);
  }
  const stop = new AbortController();
  const entry: Entry = {
    lookup: ask(name, fetchImpl, stop),
    until: Infinity,
    stop,
    waiters: 0,
  };
  cache.set(name, entry);
  entry.lookup.then(lookup => {
    entry.until = Date.now() + CACHE_TTL_MS;
    if (cache.get(name) === entry && lookup.kind === 'network') {
      cache.delete(name);
    }
  });
  return join(name, entry, signal);
};

/** Compares a lookup with the address the payment goes to. */
export const zcashMeCheckFor = (
  name: string,
  lookup: ZcashMeLookup,
  payTo: string,
): ZcashMeCheck => {
  if (lookup.kind === 'not-found') {
    return { kind: 'none' };
  }
  if (lookup.kind === 'network' || lookup.kind === 'aborted') {
    return { kind: 'unchecked', name };
  }
  const { profile } = lookup;
  if (profile.address !== payTo) {
    return { kind: 'other-address', profile };
  }
  return profile.addressVerified
    ? { kind: 'verified', profile }
    : { kind: 'unverified', profile };
};
