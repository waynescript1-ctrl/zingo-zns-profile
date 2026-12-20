// The whole ZNS registry in memory, for matching names on the device. The
// pages travel the lookup route the setting picks, Nym only when private
// lookups are on, and a failed download leaves no registry behind.

import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import { lookupOn, refusesDirect } from './lookupRoute';
import type {
  LookupOutcome,
  LookupRequest,
  LookupResponse,
  LookupRoute,
} from './lookupTransport';
import { znsName } from './znsName';
import { carriesSignature } from './znsRecordGate';
import { ZNS_INDEXER, ZnsHold, ZnsNetwork, holdOf } from './znsRpc';

/** Names per page, small enough for the 64 KB answer limit of the mixnet request. */
export const REGISTRY_PAGE = 100;
/** The largest page in bytes, the answer limit of the mixnet request. */
export const REGISTRY_MAX_PAGE_BYTES = 64 * 1024;
/** The most pages one download asks for. */
export const REGISTRY_MAX_PAGES = 40;
/** A registry older than this is downloaded again before a payment or a name check. */
export const REGISTRY_FRESH_MS = 60 * 1000;
/** A registry older than this is downloaded again on the next lookup. */
export const REGISTRY_TTL_MS = 5 * 60 * 1000;
/** A failed download is tried again only after this long, unless the lookup is fresh. */
export const REGISTRY_RETRY_MS = 30 * 1000;

export type RegistryEntry = {
  address: string;
  hold?: ZnsHold;
  /** The whole record, kept when it carries a signature, for the signature gate. */
  signed?: unknown;
};

export type ZnsRegistry = {
  route: LookupRoute;
  byName: Map<string, RegistryEntry>;
  byAddress: Map<string, string[]>;
  /** Names the pages hold more than once with different addresses, left out of both maps. */
  doubled: Set<string>;
  count: number;
  /** The SHA-256 of the downloaded pages, joined in order. */
  sha256: string;
  at: number;
};

/** `nym-only`: the Nym-only setting refused a direct download. */
export type RegistryFailure = 'mixnet' | 'network' | 'too-large' | 'nym-only';

export type RegistryOutcome =
  | { kind: 'registry'; registry: ZnsRegistry }
  | { kind: 'failed'; reason: RegistryFailure };

export type RegistryStatus =
  | { kind: 'none' }
  | {
      kind: 'loaded';
      count: number;
      sha256: string;
      at: number;
      route: LookupRoute;
    }
  | { kind: 'failed'; reason: RegistryFailure };

let on = false;
let generation = 0;
let version = 0;
const loaded: Map<string, ZnsRegistry> = new Map();
const failures: Map<string, { reason: RegistryFailure; at: number }> =
  new Map();
const pending: Map<string, Promise<RegistryOutcome>> = new Map();
const listeners: Set<() => void> = new Set();

const keyOf = (network: ZnsNetwork, route: LookupRoute) =>
  `${route}:${network}`;

const tell = () => {
  version += 1;
  listeners.forEach(listener => listener());
};

/** A number that grows whenever the registry or its status changes. */
export const registryVersion = (): number => version;

/** Whether names are matched against the downloaded registry. */
export const localRegistryOn = (): boolean => on;

/** Sets local matching, and forgets the registry when it turns off. */
export const setLocalRegistry = (next: boolean): void => {
  on = next;
  if (!next) {
    clearRegistry();
  }
};

/** Forgets every downloaded registry and failure, and drops downloads in flight. */
export const clearRegistry = (): void => {
  generation += 1;
  loaded.clear();
  failures.clear();
  pending.clear();
  tell();
};

/** Calls `listener` whenever a download ends or the registry is forgotten. */
export const subscribeRegistry = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** The `resolve` request for one page of every registered name. */
export const registryRequest = (
  network: ZnsNetwork,
  offset: number,
): LookupRequest => ({
  method: 'POST',
  url: ZNS_INDEXER[network],
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    jsonrpc: '2.0',
    id: 1,
    method: 'resolve',
    params: { query: '', limit: REGISTRY_PAGE, offset },
  }),
});

/** The records of one page, or malformed for an answer that is not a JSON-RPC list. */
export const parseRegistryPage = (
  response: LookupResponse,
): { kind: 'page'; records: unknown[] } | { kind: 'malformed' } => {
  if (response.status !== 200) {
    return { kind: 'malformed' };
  }
  try {
    const answer: unknown = JSON.parse(response.body);
    const records =
      typeof answer === 'object' && answer !== null && 'result' in answer
        ? answer.result
        : undefined;
    return Array.isArray(records)
      ? { kind: 'page', records }
      : { kind: 'malformed' };
  } catch {
    return { kind: 'malformed' };
  }
};

const field = (record: unknown, key: string): unknown =>
  typeof record === 'object' && record !== null && key in record
    ? Object.getOwnPropertyDescriptor(record, key)?.value
    : undefined;

/** The registry of a list of records, keyed by normalized name and by address. */
export const buildRegistry = (
  records: unknown[],
  route: LookupRoute,
  bodies: string[],
  at: number,
): ZnsRegistry => {
  const byName: Map<string, RegistryEntry> = new Map();
  const byAddress: Map<string, string[]> = new Map();
  const doubled: Set<string> = new Set();
  for (const record of records) {
    const rawName = field(record, 'name');
    const rawAddress = field(record, 'address');
    const name =
      typeof rawName === 'string' ? znsName(`${rawName}.zcash`) : null;
    const address = typeof rawAddress === 'string' ? rawAddress.trim() : '';
    if (!name || name !== rawName || !address) {
      continue;
    }
    const kept = byName.get(name);
    if (kept) {
      if (kept.address !== address) {
        doubled.add(name);
      }
      continue;
    }
    const hold = holdOf(record);
    byName.set(name, {
      address,
      ...(hold ? { hold } : {}),
      ...(carriesSignature(record) ? { signed: record } : {}),
    });
    byAddress.set(address, [...(byAddress.get(address) ?? []), name]);
  }
  for (const name of doubled) {
    byName.delete(name);
  }
  for (const [address, names] of byAddress) {
    const kept = names.filter(name => !doubled.has(name));
    if (kept.length > 0) {
      byAddress.set(address, kept);
    } else {
      byAddress.delete(address);
    }
  }
  return {
    route,
    byName,
    byAddress,
    doubled,
    count: byName.size,
    sha256: bytesToHex(sha256(utf8ToBytes(bodies.join('\n')))),
    at,
  };
};

const failureOf = (outcome: LookupOutcome): RegistryFailure =>
  outcome.kind === 'failed' && outcome.reason === 'nym-only'
    ? 'nym-only'
    : outcome.route === 'nym'
      ? 'mixnet'
      : 'network';

const download = async (
  network: ZnsNetwork,
  route: LookupRoute,
  started: number,
): Promise<RegistryOutcome> => {
  const send = lookupOn(route);
  const records: unknown[] = [];
  const bodies: string[] = [];
  for (let page = 0; page < REGISTRY_MAX_PAGES; page += 1) {
    if (started !== generation) {
      return { kind: 'failed', reason: route === 'nym' ? 'mixnet' : 'network' };
    }
    const outcome = await send(registryRequest(network, page * REGISTRY_PAGE));
    if (outcome.kind === 'failed') {
      return { kind: 'failed', reason: failureOf(outcome) };
    }
    if (utf8ToBytes(outcome.response.body).length > REGISTRY_MAX_PAGE_BYTES) {
      return { kind: 'failed', reason: 'too-large' };
    }
    const read = parseRegistryPage(outcome.response);
    if (read.kind === 'malformed') {
      return { kind: 'failed', reason: 'network' };
    }
    records.push(...read.records);
    bodies.push(outcome.response.body);
    if (read.records.length < REGISTRY_PAGE) {
      return {
        kind: 'registry',
        registry: buildRegistry(records, route, bodies, Date.now()),
      };
    }
  }
  return { kind: 'failed', reason: 'too-large' };
};

/**
 * The registry of `network` on `route`: the one in memory while it is younger
 * than five minutes, or than a minute with `fresh`, else a new download. A
 * download that failed less than 30 s ago answers again as failed unless the
 * lookup is fresh. With `force` (Refresh in Settings) it always downloads,
 * joining a download already running. Never throws, and a failure keeps no
 * registry.
 */
export const loadRegistry = (
  network: ZnsNetwork,
  route: LookupRoute,
  { fresh = false, force = false }: { fresh?: boolean; force?: boolean } = {},
): Promise<RegistryOutcome> => {
  // Nym only: a registry fetched direct earlier is not handed out either.
  if (refusesDirect(route)) {
    return Promise.resolve({ kind: 'failed', reason: 'nym-only' });
  }
  const key = keyOf(network, route);
  const kept = loaded.get(key);
  const age = kept ? Date.now() - kept.at : Infinity;
  if (!force && kept && age < (fresh ? REGISTRY_FRESH_MS : REGISTRY_TTL_MS)) {
    return Promise.resolve({ kind: 'registry', registry: kept });
  }
  const failed = failures.get(key);
  if (
    !force &&
    !fresh &&
    failed &&
    Date.now() - failed.at < REGISTRY_RETRY_MS
  ) {
    return Promise.resolve({ kind: 'failed', reason: failed.reason });
  }
  const running = pending.get(key);
  if (running) {
    return running;
  }
  const started = generation;
  const asked = download(network, route, started).then(outcome => {
    if (started !== generation) {
      return outcome;
    }
    pending.delete(key);
    if (outcome.kind === 'registry') {
      loaded.set(key, outcome.registry);
      failures.delete(key);
    } else {
      loaded.delete(key);
      failures.set(key, { reason: outcome.reason, at: Date.now() });
    }
    tell();
    return outcome;
  });
  pending.set(key, asked);
  return asked;
};

/** What the last download of `network` on `route` gave, for the settings screen. */
export const registryStatus = (
  network: ZnsNetwork,
  route: LookupRoute,
): RegistryStatus => {
  const kept = loaded.get(keyOf(network, route));
  if (kept) {
    return {
      kind: 'loaded',
      count: kept.count,
      sha256: kept.sha256,
      at: kept.at,
      route: kept.route,
    };
  }
  const failure = failures.get(keyOf(network, route));
  return failure
    ? { kind: 'failed', reason: failure.reason }
    : { kind: 'none' };
};

/** When the registry of `network` on `route` arrived, undefined without one. */
export const registryAt = (
  network: ZnsNetwork,
  route: LookupRoute,
): number | undefined => {
  const kept = loaded.get(keyOf(network, route));
  return kept && Date.now() - kept.at < REGISTRY_TTL_MS ? kept.at : undefined;
};
