import { countRequest } from './requestCounter';
import { ZNS } from 'zcashname-sdk';
import { ChainNameEnum } from '@app/AppState';
import { znsName } from './znsName';
import { currentLookupRoute, lookupOn, refusesDirect } from './lookupRoute';
import { loadRegistry, localRegistryOn, registryAt } from './znsRegistry';
import { gateRecord } from './znsRecordGate';
import type { LookupRoute } from './lookupTransport';
import {
  EVENTS_LIMIT,
  ZnsHold,
  ZnsNetwork,
  ZnsRegistration,
  askZnsIndexer,
  askZnsRegistration,
  holdOf,
  registrationInEvents,
} from './znsRpc';

// Zcash Name Service (ZNS) resolution for the Send recipient field.
//
// With private lookups on, the request travels the Nym mixnet as the JSON-RPC
// call in znsRpc.ts, and a mixnet failure comes back as `mixnet`. With them
// off, the SDK sends it from the device's IP, as zingo-pc does.
//
// zingo-pc drives this same SDK from its Electron main process because its
// renderer cannot reach the network (CSP, CORS from file://, sandboxing).
// React Native has no such restriction, so the SDK is called directly here —
// and using the SDK rather than hand-rolling the JSON-RPC keeps the protocol
// details somebody else's to maintain.

const RESOLVE_TIMEOUT_MS = 5000;
export const CACHE_TTL_MS = 5 * 60 * 1000;

export type ZnsResolution =
  | {
      ok: true;
      address: string;
      via?: 'nym';
      /** The registration behind the name, when the indexer named it. */
      registration?: ZnsRegistration;
      /** The record named an unknown action, or its events gave no registration. */
      registrationUnread?: true;
      /** The record's operator signature verified; absent when the record carried none. */
      signature?: 'verified';
    }
  | {
      ok: false;
      /** `bad-signature`: the record carried a signature that did not verify, so its address is refused. */
      reason:
        | 'not-found'
        | 'network'
        | 'mixnet'
        /** Nym only is on and the lookup would have gone direct, so it was not sent. */
        | 'nym-only'
        | 'unsupported-chain'
        | 'bad-signature';
    };

// The resolver runs off a debounced keystroke, so the client is kept per
// network rather than rebuilt on every lookup.
const clients: Map<string, ZNS> = new Map();

/** The ZNS network of a chain, null for a chain without ZNS. */
export const networkOf = (chainName: ChainNameEnum): ZnsNetwork | null =>
  chainName === ChainNameEnum.mainChainName
    ? 'mainnet'
    : chainName === ChainNameEnum.testChainName
      ? 'testnet'
      : null;

/** The SDK client of `network`, made once. */
export const clientFor = (network: ZnsNetwork): ZNS => {
  const cached = clients.get(network);
  if (cached) {
    return cached;
  }
  const client = new ZNS({ network });
  clients.set(network, client);
  return client;
};

export { isSameZnsAlias, isZnsAlias } from './znsName';

/** The prefixes of the addresses each network pays. */
const ADDRESS_ON: Record<ZnsNetwork, RegExp> = {
  mainnet: /^(u1|zs1|t1|t3|tex1)[0-9a-z]+$/i,
  testnet: /^(utest1|ztestsapling1|tm|t2|textest1)[0-9a-z]+$/i,
};

/**
 * Found names and names nobody holds, by route, chain and name, for five
 * minutes. The route is part of the key: an answer fetched in the open is
 * never handed back as a private one after private lookups are turned on, and
 * a lookup over Nym asks the mixnet again instead.
 */
const cache: Map<string, { found: ZnsResolution; until: number }> = new Map();

/** Forgets every cached answer. */
export const clearZnsCache = (): void => cache.clear();

/** When the cached answer for `alias` on the current route arrived, undefined without one. */
export const znsAnsweredAt = (
  alias: string,
  chainName: ChainNameEnum,
): number | undefined => {
  const name = znsName(alias);
  const network = networkOf(chainName);
  if (localRegistryOn()) {
    return name && network
      ? registryAt(network, currentLookupRoute())
      : undefined;
  }
  const hit = name
    ? cache.get(`${currentLookupRoute()}:${chainName}:${name}`)
    : undefined;
  return hit && hit.until > Date.now() ? hit.until - CACHE_TTL_MS : undefined;
};

/**
 * Resolve "alice.zcash" (or "alice.zec") to the unified address it points at.
 *
 * Never throws. On clearnet an unreachable indexer, a malformed answer or the
 * 5s deadline come back as `network`. An answer that holds no address of the
 * wallet's network comes back as `network` on either route. Over the mixnet a failed request comes
 * back as `mixnet` after at most 30s. The SDK's fetch takes no abort signal, so the
 * deadline stops us waiting on the request rather than cancelling it.
 * `fresh` skips the cache: the lookup right before a payment must see a
 * change made a minute ago. A name whose last action kept its holder costs a
 * second request on the same route, for the registration in its events.
 * `route` overrides the setting for this one lookup, with no fallback.
 * Without it, a mixnet answer that returns after the setting went off reads
 * as no answer.
 */
export const resolveZnsName = async (
  alias: string,
  chainName: ChainNameEnum,
  {
    fresh = false,
    route: forcedRoute,
  }: { fresh?: boolean; route?: LookupRoute } = {},
): Promise<ZnsResolution> => {
  const route = forcedRoute ?? currentLookupRoute();
  // Nym only refuses a direct lookup before the cache, the registry or the SDK.
  if (refusesDirect(route)) {
    return { ok: false, reason: 'nym-only' };
  }
  // A name the protocol would refuse cannot be registered, so it resolves to
  // nothing rather than being worth a round trip.
  const name = znsName(alias);
  if (name === null) {
    return { ok: false, reason: 'not-found' };
  }
  const network = networkOf(chainName);
  if (!network) {
    return { ok: false, reason: 'unsupported-chain' };
  }
  if (localRegistryOn()) {
    return resolveLocally(network, name, route, fresh);
  }
  const key = `${route}:${chainName}:${name}`;
  const cached = cache.get(key);
  if (!fresh && cached && cached.until > Date.now()) {
    return cached.found;
  }
  const asked =
    route === 'nym'
      ? await askPrivately(network, name)
      : await ask(clientFor(network), name, network);
  if (route === 'nym' && !forcedRoute && currentLookupRoute() !== 'nym') {
    return { ok: false, reason: 'mixnet' };
  }
  const found: ZnsResolution =
    asked.ok &&
    !(
      typeof asked.address === 'string' &&
      ADDRESS_ON[network].test(asked.address)
    )
      ? { ok: false, reason: 'network' }
      : asked;
  if (found.ok || found.reason === 'not-found') {
    cache.set(key, { found, until: Date.now() + CACHE_TTL_MS });
  }
  return found;
};

/**
 * Looks the name up in the downloaded registry, with no request that carries
 * the name. A record whose last action kept its holder reads as an unread
 * registration, since its events would need a request with the name.
 */
const resolveLocally = async (
  network: ZnsNetwork,
  name: string,
  route: LookupRoute,
  fresh: boolean,
): Promise<ZnsResolution> => {
  const outcome = await loadRegistry(network, route, { fresh });
  if (outcome.kind === 'failed') {
    return {
      ok: false,
      reason:
        outcome.reason === 'mixnet' || outcome.reason === 'nym-only'
          ? outcome.reason
          : 'network',
    };
  }
  if (outcome.registry.doubled.has(name)) {
    return { ok: false, reason: 'network' };
  }
  const entry = outcome.registry.byName.get(name);
  if (!entry) {
    return { ok: false, reason: 'not-found' };
  }
  if (!ADDRESS_ON[network].test(entry.address)) {
    return { ok: false, reason: 'network' };
  }
  const gate = gateRecord(entry.signed, network);
  if (gate.kind === 'refused') {
    return { ok: false, reason: 'bad-signature' };
  }
  return {
    ok: true,
    address: entry.address,
    ...(gate.kind === 'verified' ? { signature: 'verified' } : {}),
    ...(outcome.registry.route === 'nym' ? { via: 'nym' } : {}),
    ...(entry.hold?.kind === 'start'
      ? { registration: entry.hold.registration }
      : { registrationUnread: true }),
  };
};

/** Asks the indexer over the Nym mixnet, with no clearnet retry. */
const askPrivately = async (
  network: ZnsNetwork,
  name: string,
): Promise<ZnsResolution> => {
  const lookup = lookupOn('nym');
  const answer = await askZnsIndexer(network, name, lookup);
  if (answer.kind === 'address') {
    const gate = gateRecord(answer.signed, network);
    if (gate.kind === 'refused') {
      return { ok: false, reason: 'bad-signature' };
    }
    const read = await registrationFor(answer.hold, () =>
      askZnsRegistration(network, name, lookup),
    );
    return {
      ok: true,
      address: answer.address,
      ...(answer.via === 'nym' ? { via: 'nym' } : {}),
      ...(gate.kind === 'verified' ? { signature: 'verified' } : {}),
      ...read,
    };
  }
  return answer.kind === 'not-found'
    ? { ok: false, reason: 'not-found' }
    : { ok: false, reason: answer.reason };
};

/**
 * The registration behind a name: the one its record starts, else the
 * latest one in its events when the last action kept the holder, and
 * unread for an unknown action, a record with no readable action, txid and
 * height, or events that name none.
 */
const registrationFor = async (
  hold: ZnsHold | undefined,
  events: () => Promise<ZnsRegistration | undefined>,
): Promise<{ registration?: ZnsRegistration; registrationUnread?: true }> => {
  if (hold?.kind === 'start') {
    return { registration: hold.registration };
  }
  if (hold?.kind === 'unknown') {
    return { registrationUnread: true };
  }
  if (hold?.kind === 'kept') {
    const registration = await events();
    return registration ? { registration } : { registrationUnread: true };
  }
  return { registrationUnread: true };
};

/** Settles with `asked`, or rejects after the clearnet deadline. */
const withinDeadline = async <T>(asked: Promise<T>): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      asked,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(
          () => reject(new Error('ZNS resolve timed out')),
          RESOLVE_TIMEOUT_MS,
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
};

const ask = async (
  client: ZNS,
  name: string,
  network: ZnsNetwork,
): Promise<ZnsResolution> => {
  try {
    countRequest('zns', 'clearnet');
    const found = await withinDeadline(client.resolveName(name));
    if (Array.isArray(found)) {
      return { ok: false, reason: 'network' };
    }
    if (!found?.address) {
      return { ok: false, reason: 'not-found' };
    }
    const gate = gateRecord(found, network);
    if (gate.kind === 'refused') {
      return { ok: false, reason: 'bad-signature' };
    }
    const read = await registrationFor(holdOf(found), () => {
      countRequest('zns', 'clearnet');
      return withinDeadline(client.events({ name, limit: EVENTS_LIMIT }))
        .then(page => registrationInEvents(page.events))
        .catch(() => undefined);
    });
    return {
      ok: true,
      address: found.address,
      ...(gate.kind === 'verified' ? { signature: 'verified' } : {}),
      ...read,
    };
  } catch {
    return { ok: false, reason: 'network' };
  }
};

export default resolveZnsName;
