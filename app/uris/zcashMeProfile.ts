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
const MAX_CACHED = 200;
const USERNAME = /^[A-Za-z0-9_-]{1,62}$/;
const MAX_BODY_CHARS = 64 * 1024;
const MAX_DISPLAY_NAME = 64;
const JSON_TYPE = /^application\/json\s*(?:;|$)/i;
/** A C0 or C1 control, DEL, or a bidi mark, embedding, override or isolate. */
const unsafe = (cp: number) =>
  cp < 0x20 ||
  (cp >= 0x7f && cp <= 0x9f) ||
  cp === 0x061c ||
  cp === 0x200e ||
  cp === 0x200f ||
  (cp >= 0x202a && cp <= 0x202e) ||
  (cp >= 0x2066 && cp <= 0x2069);
const hasUnsafe = (text: string) =>
  [...text].some(c => unsafe(c.codePointAt(0) ?? 0));
const dropUnsafe = (text: string) =>
  [...text].filter(c => !unsafe(c.codePointAt(0) ?? 0)).join('');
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
) => Promise<{
  status: number;
  headers: { get: (name: string) => string | null };
  text: () => Promise<string>;
}>;

/** A text field without control and bidi characters, cut to `max`. */
const field = (raw: unknown, max: number): string | undefined => {
  if (typeof raw !== 'string') {
    return undefined;
  }
  const clean = dropUnsafe(raw).trim().slice(0, max);
  return clean === '' ? undefined : clean;
};

const linksOf = (raw: unknown): ZcashMeLink[] =>
  (Array.isArray(raw) ? raw : [])
    .flatMap(entry => {
      if (typeof entry !== 'object' || entry === null) {
        return [];
      }
      const { platform, label, url } = entry as Record<string, unknown>;
      const name = field(platform, 40);
      const href = typeof url === 'string' ? url.trim() : '';
      if (
        !name ||
        href.length > 300 ||
        hasUnsafe(href) ||
        !/^https:\/\/[^\s/]+\.[^\s/]+\S*$/i.test(href)
      ) {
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
  const address = typeof b.address === 'string' ? b.address.trim() : '';
  if (!address || address.length > 1000) {
    return { kind: 'network' };
  }
  return {
    kind: 'profile',
    profile: {
      username,
      displayName: field(b.display_name, MAX_DISPLAY_NAME),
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
    if (
      res.status !== 200 ||
      !JSON_TYPE.test(res.headers.get('content-type') ?? '') ||
      Number(res.headers.get('content-length') ?? 0) > MAX_BODY_CHARS
    ) {
      return { kind: 'network' };
    }
    const body = await res.text();
    if (body.length > MAX_BODY_CHARS) {
      return { kind: 'network' };
    }
    return parseZcashMeProfile(JSON.parse(body), name);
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
  answer?: ZcashMeLookup;
  until: number;
  stop: AbortController;
  waiters: number;
};

/** Profiles and missing names of up to 200 usernames for ten minutes, held in memory. */
const cache: Map<string, Entry> = new Map();

/** Forgets every cached lookup. */
export const clearZcashMeCache = (): void => cache.clear();

/** The number of names the cache holds. */
export const zcashMeCacheSize = (): number => cache.size;

/** Drops the expired answers, then the oldest names past 199. */
const prune = (now: number) => {
  for (const [name, entry] of cache) {
    if (entry.until <= now) {
      cache.delete(name);
    }
  }
  for (const name of cache.keys()) {
    if (cache.size < MAX_CACHED) {
      break;
    }
    cache.delete(name);
  }
};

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
  prune(Date.now());
  const stop = new AbortController();
  const entry: Entry = {
    lookup: ask(name, fetchImpl, stop),
    until: Infinity,
    stop,
    waiters: 0,
  };
  cache.set(name, entry);
  entry.lookup.then(lookup => {
    entry.answer = lookup;
    entry.until = Date.now() + CACHE_TTL_MS;
    if (cache.get(name) === entry && lookup.kind === 'network') {
      cache.delete(name);
    }
  });
  return join(name, entry, signal);
};

/** The settled, unexpired answer the cache holds for `username`, without a request. */
export const peekZcashMe = (username: string): ZcashMeLookup | undefined => {
  const name = zcashMeUsername(username);
  const hit = name ? cache.get(name) : undefined;
  return hit && hit.until > Date.now() ? hit.answer : undefined;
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
