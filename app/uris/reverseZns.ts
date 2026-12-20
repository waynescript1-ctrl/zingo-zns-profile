import { countRequest } from './requestCounter';
import { ChainNameEnum } from '@app/AppState';
import { currentLookupRoute, lookup, refusesDirect } from './lookupRoute';
import { clientFor, networkOf, resolveZnsName } from './resolveZnsName';
import { znsName } from './znsName';
import { loadRegistry, localRegistryOn } from './znsRegistry';
import {
  REVERSE_LIMIT,
  ZnsNetwork,
  ZnsReverseAnswer,
  askZnsReverse,
} from './znsRpc';

// The ZNS names of the addresses in History. A name from the reverse index
// counts only once its forward lookup, on the route Send would take, returns
// the same address. The holder of a name picks its address, and a match
// proves only that the holder pointed the name there.

/** The ZNS name of a History address, or why there is none. */
export type HistoryName =
  | { kind: 'named'; name: string; via?: 'nym' }
  /** More than one name points at the address, and none of them is shown. */
  | { kind: 'several' }
  | { kind: 'unnamed' }
  | { kind: 'failed'; reason: 'mixnet' | 'network' | 'nym-only' };

const REVERSE_TIMEOUT_MS = 5000;
/** The most reverse names one address gets a forward check for. */
const MAX_CHECKED = 3;
/** How many addresses are looked up at once. */
const PARALLEL = 2;
const FOUND_TTL_MS = 30 * 60 * 1000;
const FAILED_TTL_MS = 60 * 1000;

const UA_PREFIX: Record<ZnsNetwork, RegExp> = {
  mainnet: /^u1[02-9ac-hj-np-z]+$/,
  testnet: /^utest1[02-9ac-hj-np-z]+$/,
};

/** Whether ZNS can hold `address` on `network`: registrations carry unified addresses only. */
export const reverseLookupable = (
  network: ZnsNetwork,
  address: string,
): boolean => UA_PREFIX[network].test(address);

const askClearnet = async (
  network: ZnsNetwork,
  address: string,
): Promise<ZnsReverseAnswer> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  countRequest('zns', 'clearnet');
  try {
    const found = await Promise.race([
      clientFor(network).resolveAddress(address, REVERSE_LIMIT),
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(
          () => reject(new Error('ZNS reverse timed out')),
          REVERSE_TIMEOUT_MS,
        );
      }),
    ]);
    return {
      kind: 'names',
      names: (found ?? []).map(entry => entry.name),
      via: 'clearnet',
    };
  } catch {
    return { kind: 'failed', reason: 'network' };
  } finally {
    clearTimeout(timer);
  }
};

/** The names the downloaded registry maps `address` to, with no request that carries the address. */
const askRegistry = async (
  network: ZnsNetwork,
  address: string,
): Promise<ZnsReverseAnswer> => {
  const outcome = await loadRegistry(network, currentLookupRoute());
  return outcome.kind === 'failed'
    ? {
        kind: 'failed',
        reason: outcome.reason === 'mixnet' ? 'mixnet' : 'network',
      }
    : {
        kind: 'names',
        names: outcome.registry.byAddress.get(address) ?? [],
        via: outcome.registry.route,
      };
};

/**
 * The one name the indexer maps `address` to whose forward lookup returns
 * `address` again, `several` when more than one does or the indexer lists
 * more than three. With private lookups on, both lookups travel the mixnet.
 */
export const reverseZnsName = async (
  address: string,
  chainName: ChainNameEnum,
): Promise<HistoryName> => {
  const network = networkOf(chainName);
  if (!network || !reverseLookupable(network, address)) {
    return { kind: 'unnamed' };
  }
  // Nym only: neither the address nor the registry download goes direct.
  if (refusesDirect(currentLookupRoute())) {
    return { kind: 'failed', reason: 'nym-only' };
  }
  const answer = localRegistryOn()
    ? await askRegistry(network, address)
    : currentLookupRoute() === 'nym'
      ? await askZnsReverse(network, address, lookup)
      : await askClearnet(network, address);
  if (answer.kind === 'failed') {
    return answer;
  }
  const names = [
    ...new Set(answer.names.flatMap(name => znsName(`${name}.zcash`) ?? [])),
  ];
  if (names.length > MAX_CHECKED) {
    return { kind: 'several' };
  }
  const held: string[] = [];
  let allNym = answer.via === 'nym';
  for (const name of names) {
    const forward = await resolveZnsName(`${name}.zcash`, chainName);
    if (forward.ok) {
      if (forward.address === address) {
        held.push(name);
        allNym = allNym && forward.via === 'nym';
      }
    } else if (
      forward.reason === 'mixnet' ||
      forward.reason === 'network' ||
      forward.reason === 'nym-only'
    ) {
      return { kind: 'failed', reason: forward.reason };
    }
  }
  if (held.length > 1) {
    return { kind: 'several' };
  }
  return held.length === 1
    ? allNym
      ? { kind: 'named', name: held[0], via: 'nym' }
      : { kind: 'named', name: held[0] }
    : { kind: 'unnamed' };
};

type Entry = { found: HistoryName; until: number };

/** Answers by network, then address. */
const cache: Map<ZnsNetwork, Map<string, Entry>> = new Map();
const waiting: {
  network: ZnsNetwork;
  chainName: ChainNameEnum;
  address: string;
}[] = [];
const asked: Set<string> = new Set();
const listeners: Set<() => void> = new Set();
let running = 0;
/** Grows on each clear, so a lookup started before it keeps no answer. */
let generation = 0;
/** Grows whenever an answer is kept or the names are cleared. */
let version = 0;

const keyOf = (network: ZnsNetwork, address: string) => `${network}:${address}`;

const fresh = (network: ZnsNetwork, address: string): Entry | undefined => {
  const entry = cache.get(network)?.get(address);
  return entry && entry.until > Date.now() ? entry : undefined;
};

/** The cached name of `address` on the chain, undefined until one is known. */
export const historyNameOf = (
  chainName: ChainNameEnum,
  address: string,
): HistoryName | undefined => {
  const network = networkOf(chainName);
  return network ? fresh(network, address)?.found : undefined;
};

/** A number that changes whenever a History name is learned or the names are cleared. */
export const historyNamesVersion = (): number => version;

/** Calls `listener` whenever a History name is learned. */
export const subscribeHistoryNames = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Keeps the answer for `address` and tells the listeners. */
export const rememberHistoryName = (
  chainName: ChainNameEnum,
  address: string,
  found: HistoryName,
): void => {
  const network = networkOf(chainName);
  if (!network) {
    return;
  }
  const byAddress = cache.get(network) ?? new Map<string, Entry>();
  byAddress.set(address, {
    found,
    until:
      Date.now() + (found.kind === 'failed' ? FAILED_TTL_MS : FOUND_TTL_MS),
  });
  cache.set(network, byAddress);
  version += 1;
  listeners.forEach(listener => listener());
};

const drain = (): void => {
  while (running < PARALLEL && waiting.length > 0) {
    const next = waiting.shift();
    if (!next) {
      return;
    }
    running += 1;
    const started = generation;
    reverseZnsName(next.address, next.chainName)
      .then(found => {
        if (started === generation) {
          rememberHistoryName(next.chainName, next.address, found);
        }
      })
      .finally(() => {
        if (started === generation) {
          asked.delete(keyOf(next.network, next.address));
        }
        running -= 1;
        drain();
      });
  }
};

/** Queues a lookup of `address` once, unless its answer is cached. */
export const requestHistoryName = (
  chainName: ChainNameEnum,
  address: string,
): void => {
  const network = networkOf(chainName);
  if (
    !network ||
    !reverseLookupable(network, address) ||
    fresh(network, address) ||
    asked.has(keyOf(network, address))
  ) {
    return;
  }
  asked.add(keyOf(network, address));
  waiting.push({ network, chainName, address });
  drain();
};

/** Forgets every History name and drops the queue. */
export const clearHistoryNames = (): void => {
  generation += 1;
  cache.clear();
  waiting.length = 0;
  asked.clear();
  version += 1;
  listeners.forEach(listener => listener());
};
