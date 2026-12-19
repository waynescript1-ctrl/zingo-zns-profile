// The Zcash.me profile behind the ZNS name a payment goes to.
//
// Zcash.me usernames and ZNS names are two registries, and one name can
// belong to two people. The review compares the profile's address with the
// payment address and shows the outcome. The payment goes to the ZNS address.
//
// The lookup is a GET to zcash.me that carries the bare username. With
// private lookups on it travels the Nym mixnet (lookupRoute.ts), and without
// them it goes from the device's IP. The address, the amount and the memo
// stay on the device.

import {
  LookupOutcome,
  LookupRequest,
  LookupRoute,
  LookupTransport,
  fetchTransport,
  sendLookup,
} from './lookupTransport';
import { currentLookupRoute, lookup as routedLookup } from './lookupRoute';

/** The Zcash.me lookup endpoint; the username follows the slash. */
export const LOOKUP_URL = 'https://zcash.me/api/lookup/';
const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_LINKS = 4;
const MAX_CACHED = 200;
const USERNAME = /^[A-Za-z0-9_-]{1,62}$/;
const MAX_BODY_CHARS = 64 * 1024;
const MAX_DISPLAY_NAME = 64;
const JSON_TYPE = /^application\/json\s*(?:;|$)/i;
/** A C0 or C1 control, DEL, a zero-width character, or a bidi mark, embedding, override or isolate. */
const unsafe = (cp: number) =>
  cp < 0x20 ||
  (cp >= 0x7f && cp <= 0x9f) ||
  cp === 0x061c ||
  (cp >= 0x200b && cp <= 0x200f) ||
  cp === 0x2060 ||
  cp === 0xfeff ||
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
  /** Set when the answer came over the Nym mixnet. */
  via?: 'nym';
};

export type ZcashMeLookup =
  | { kind: 'profile'; profile: ZcashMeProfile }
  | { kind: 'not-found' }
  | { kind: 'network' }
  | { kind: 'mixnet' }
  | { kind: 'aborted' };

/** What the payment review shows about the Zcash.me profile of a ZNS name. */
export type ZcashMeCheck =
  | { kind: 'none' }
  | { kind: 'verified'; profile: ZcashMeProfile }
  | { kind: 'unverified'; profile: ZcashMeProfile }
  | { kind: 'other-address'; profile: ZcashMeProfile }
  | { kind: 'unchecked'; name: string; mixnet?: true };

type Fetch = Parameters<typeof fetchTransport>[1];

/** Sends a lookup request, cancelled when `signal` fires. */
type Send = (
  request: LookupRequest,
  signal: AbortSignal,
) => Promise<LookupOutcome>;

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
  send: Send,
  controller: AbortController,
): Promise<ZcashMeLookup> => {
  const outcome = await send(
    { method: 'GET', url: LOOKUP_URL + encodeURIComponent(name) },
    controller.signal,
  );
  if (outcome.kind === 'failed') {
    return outcome.route === 'nym' ? { kind: 'mixnet' } : { kind: 'network' };
  }
  const { status, contentType, contentLength, body } = outcome.response;
  if (status === 404) {
    return { kind: 'not-found' };
  }
  if (
    status !== 200 ||
    !JSON_TYPE.test(contentType) ||
    contentLength > MAX_BODY_CHARS ||
    body.length > MAX_BODY_CHARS
  ) {
    return { kind: 'network' };
  }
  try {
    const found = parseZcashMeProfile(JSON.parse(body), name);
    return found.kind === 'profile' && outcome.route === 'nym'
      ? { kind: 'profile', profile: { ...found.profile, via: 'nym' } }
      : found;
  } catch {
    return { kind: 'network' };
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

/**
 * Profiles and missing names of up to 200 usernames for ten minutes, held in
 * memory by the route that asked and the username. An answer fetched in the
 * open is never served to a lookup made with private lookups on.
 */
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
const leave = (key: string, entry: Entry) => {
  entry.waiters -= 1;
  if (entry.waiters === 0 && entry.until === Infinity) {
    entry.stop.abort();
    if (cache.get(key) === entry) {
      cache.delete(key);
    }
  }
};

/** The answer of `entry`, or `aborted` when `signal` fires first. */
const join = (
  key: string,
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
      leave(key, entry);
      resolve({ kind: 'aborted' });
    };
    signal.addEventListener('abort', onAbort);
    entry.lookup.then(lookup => {
      signal.removeEventListener('abort', onAbort);
      resolve(lookup);
    });
  });
};

type LookupOptions = {
  fetchImpl?: Fetch;
  transport?: LookupTransport;
  signal?: AbortSignal;
};

/** The route a lookup takes: the given transport's or fetch's, else the setting's. */
const routeOf = ({ fetchImpl, transport }: LookupOptions): LookupRoute =>
  transport?.route ?? (fetchImpl ? 'clearnet' : currentLookupRoute());

/** The cache key of `name` asked on `route`. */
const keyOf = (route: LookupRoute, name: string): string => `${route}:${name}`;

/** The sender for a lookup: the given transport or fetch, else the route the setting picks. */
const senderFor = ({ fetchImpl, transport }: LookupOptions): Send => {
  const given =
    transport ?? (fetchImpl && fetchTransport('clearnet', fetchImpl));
  if (given) {
    return (request, signal) =>
      sendLookup(given.route, { [given.route]: given }, request, signal);
  }
  return (request, signal) => routedLookup(request, signal);
};

/**
 * Asks Zcash.me for the profile of `username` within the route's deadline, and never throws.
 * The request stops when every caller waiting on it has fired its `signal`.
 */
export const lookupZcashMe = (
  username: string,
  options: LookupOptions = {},
): Promise<ZcashMeLookup> => {
  const { signal } = options;
  const name = zcashMeUsername(username);
  if (!name) {
    return Promise.resolve({ kind: 'not-found' });
  }
  if (signal?.aborted) {
    return Promise.resolve({ kind: 'aborted' });
  }
  const key = keyOf(routeOf(options), name);
  const hit = cache.get(key);
  if (hit && hit.until > Date.now()) {
    return join(key, hit, signal);
  }
  prune(Date.now());
  const stop = new AbortController();
  const entry: Entry = {
    lookup: ask(name, senderFor(options), stop),
    until: Infinity,
    stop,
    waiters: 0,
  };
  cache.set(key, entry);
  entry.lookup.then(lookup => {
    entry.answer = lookup;
    entry.until = Date.now() + CACHE_TTL_MS;
    if (
      cache.get(key) === entry &&
      (lookup.kind === 'network' || lookup.kind === 'mixnet')
    ) {
      cache.delete(key);
    }
  });
  return join(key, entry, signal);
};

/** The settled, unexpired answer the cache holds for `username` on the current route, without a request. */
export const peekZcashMe = (username: string): ZcashMeLookup | undefined => {
  const name = zcashMeUsername(username);
  const hit = name ? cache.get(keyOf(currentLookupRoute(), name)) : undefined;
  return hit && hit.until > Date.now() ? hit.answer : undefined;
};

/** When the cached answer for `username` on the current route arrived, undefined without one. */
export const zcashMeAnsweredAt = (username: string): number | undefined => {
  const name = zcashMeUsername(username);
  const hit = name ? cache.get(keyOf(currentLookupRoute(), name)) : undefined;
  return hit?.answer && hit.until > Date.now()
    ? hit.until - CACHE_TTL_MS
    : undefined;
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
  if (lookup.kind === 'mixnet') {
    return { kind: 'unchecked', name, mixnet: true };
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
