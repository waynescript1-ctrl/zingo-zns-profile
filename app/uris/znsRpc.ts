// The ZNS indexer calls a private lookup makes, JSON-RPC `resolve` by name
// and by address, built and read here for the routes the SDK's own fetch
// cannot take.

import type {
  LookupOutcome,
  LookupRequest,
  LookupResponse,
} from './lookupTransport';

export type ZnsNetwork = 'mainnet' | 'testnet';

/** The ZNS indexers zcashname-sdk 0.12 talks to. */
export const ZNS_INDEXER: Record<ZnsNetwork, string> = {
  mainnet: 'https://light.zcash.me/zns-mainnet',
  testnet: 'https://light.zcash.me/zns-testnet',
};

/** The `resolve` request for a normalized name. */
export const znsResolveRequest = (
  network: ZnsNetwork,
  name: string,
): LookupRequest => ({
  method: 'POST',
  url: ZNS_INDEXER[network],
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    jsonrpc: '2.0',
    id: 1,
    method: 'resolve',
    params: { query: name },
  }),
});

export type ZnsAnswer =
  | { kind: 'address'; address: string }
  | { kind: 'not-found' }
  | { kind: 'malformed' };

/** Reads the indexer's answer to `resolve`. */
export const parseZnsResolve = (response: LookupResponse): ZnsAnswer => {
  if (response.status !== 200) {
    return { kind: 'malformed' };
  }
  try {
    const answer: unknown = JSON.parse(response.body);
    if (
      typeof answer !== 'object' ||
      answer === null ||
      !('result' in answer)
    ) {
      return { kind: 'malformed' };
    }
    const found: unknown = answer.result;
    if (found === null) {
      return { kind: 'not-found' };
    }
    const address =
      typeof found === 'object' && 'address' in found ? found.address : '';
    return typeof address === 'string' && address.trim() !== ''
      ? { kind: 'address', address: address.trim() }
      : { kind: 'malformed' };
  } catch {
    return { kind: 'malformed' };
  }
};

export type ZnsIndexerAnswer =
  | { kind: 'address'; address: string; via: LookupOutcome['route'] }
  | { kind: 'not-found' }
  | { kind: 'failed'; reason: 'mixnet' | 'network' };

/** Asks the indexer of `network` for a normalized name with `send`. */
export const askZnsIndexer = async (
  network: ZnsNetwork,
  name: string,
  send: (request: LookupRequest) => Promise<LookupOutcome>,
): Promise<ZnsIndexerAnswer> => {
  const outcome = await send(znsResolveRequest(network, name));
  if (outcome.kind === 'failed') {
    return {
      kind: 'failed',
      reason: outcome.route === 'nym' ? 'mixnet' : 'network',
    };
  }
  const answer = parseZnsResolve(outcome.response);
  if (answer.kind === 'malformed') {
    return { kind: 'failed', reason: 'network' };
  }
  return answer.kind === 'address'
    ? { kind: 'address', address: answer.address, via: outcome.route }
    : answer;
};

/** The most names one reverse lookup asks the indexer for. */
export const REVERSE_LIMIT = 5;

/** The `resolve` request for the names that point at a unified address. */
export const znsReverseRequest = (
  network: ZnsNetwork,
  address: string,
): LookupRequest => ({
  method: 'POST',
  url: ZNS_INDEXER[network],
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    jsonrpc: '2.0',
    id: 1,
    method: 'resolve',
    params: { query: address, limit: REVERSE_LIMIT },
  }),
});

export type ZnsReverse =
  { kind: 'names'; names: string[] } | { kind: 'malformed' };

/** Reads the indexer's answer to a reverse `resolve`. */
export const parseZnsReverse = (response: LookupResponse): ZnsReverse => {
  if (response.status !== 200) {
    return { kind: 'malformed' };
  }
  try {
    const answer: unknown = JSON.parse(response.body);
    if (
      typeof answer !== 'object' ||
      answer === null ||
      !('result' in answer)
    ) {
      return { kind: 'malformed' };
    }
    const found: unknown = answer.result;
    if (found === null) {
      return { kind: 'names', names: [] };
    }
    if (!Array.isArray(found)) {
      return { kind: 'malformed' };
    }
    const names = found.flatMap((entry: unknown) =>
      typeof entry === 'object' &&
      entry !== null &&
      'name' in entry &&
      typeof entry.name === 'string'
        ? [entry.name]
        : [],
    );
    return { kind: 'names', names };
  } catch {
    return { kind: 'malformed' };
  }
};

export type ZnsReverseAnswer =
  | { kind: 'names'; names: string[]; via: LookupOutcome['route'] }
  | { kind: 'failed'; reason: 'mixnet' | 'network' };

/** Asks the indexer of `network` for the names of `address` with `send`. */
export const askZnsReverse = async (
  network: ZnsNetwork,
  address: string,
  send: (request: LookupRequest) => Promise<LookupOutcome>,
): Promise<ZnsReverseAnswer> => {
  const outcome = await send(znsReverseRequest(network, address));
  if (outcome.kind === 'failed') {
    return {
      kind: 'failed',
      reason: outcome.route === 'nym' ? 'mixnet' : 'network',
    };
  }
  const answer = parseZnsReverse(outcome.response);
  return answer.kind === 'malformed'
    ? { kind: 'failed', reason: 'network' }
    : { kind: 'names', names: answer.names, via: outcome.route };
};
